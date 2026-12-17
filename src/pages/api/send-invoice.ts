import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument, PDFString, rgb, StandardFonts } from 'pdf-lib';
import * as fontkit from '@pdf-lib/fontkit';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function checkAdmin(req: NextApiRequest): Promise<number> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return 401;

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user?.email) return 401;

  const email = data.user.email.trim().toLowerCase();
  const admins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return admins.includes(email) ? 200 : 403;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const authStatus = await checkAdmin(req);
  if (authStatus !== 200) {
    return res.status(authStatus).json({ error: authStatus === 401 ? 'Unauthorized' : 'Forbidden' });
  }

   const { invoiceId } = req.body;

  const { data: invoice, error } = await supabase
    .from('invoices')
    .select('*')
    .eq('id', invoiceId)
    .single();

   if (error || !invoice) return res.status(404).json({ error: '請求書が見つかりません' });

  const fontPath = path.join(process.cwd(), 'public', 'fonts', 'NotoSansJP-Regular.ttf');
  const boldFontPath = path.join(process.cwd(), 'public', 'fonts', 'PhillySans.otf');
  const fontBytes = fs.readFileSync(fontPath);
  const boldFontBytes = fs.readFileSync(boldFontPath);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(fontBytes);
  const boldFont = await pdfDoc.embedFont(boldFontBytes);
  const englishFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const page = pdfDoc.addPage([595, 842]);
  const { width, height } = page.getSize();

  page.drawText('請求書', {
    x: 50, y: height - 80,
    size: 28, font, color: rgb(0.1, 0.1, 0.1)
  });

  page.drawText(process.env.SENDER_COMPANY_NAME || '', {
    x: 350, y: height - 60,
    size: 11, font
  });
  page.drawText(process.env.SENDER_ADDRESS || '', {
    x: 350, y: height - 78,
    size: 11, font
  });
  page.drawText(process.env.SENDER_PHONE || '', {
    x: 350, y: height - 96,
    size: 11, font
  });

  const stampX = 455;
  const stampY = height - 50;
  const stampSize = 75;
  const stampFontSize = 50;

  page.drawRectangle({
    x: stampX, y: stampY - stampSize,
    width: stampSize, height: stampSize,
    borderColor: rgb(0.85, 0, 0),
    borderWidth: 3,
    opacity: 0.7
  });

  const texts = ['ADI', 'KIO', 'TEC'];
  const lineHeight = stampSize / 3.5
  ;

  for (let i = 0; i < texts.length; i++) {
    const textWidth = boldFont.widthOfTextAtSize(texts[i], stampFontSize);
    const shiftX = i === 2 ? 2 : 0;   // TEC は左へ
    const shiftY = i === 2 ? 0 : 4;    // ADI と KIO は上へ
    const textX = stampX + (stampSize - textWidth) / 2 - 1 + shiftX;
    const offset = i === 1 ? 1 : 0;  // 真ん中だけ下げる
    const textY = stampY - lineHeight * (i + 1) - 10 + offset + shiftY;
    page.drawText(texts[i], {
      x: textX, y: textY,
      size: stampFontSize, font: boldFont, color: rgb(0.85, 0, 0),
      opacity: 0.7  // ← 追加（0〜1、小さいほど薄い）
    });
  }
  page.drawText(`宛先: ${invoice.company_name} 様`, {
    x: 50, y: height - 130,
    size: 26, font
  });
  page.drawText(`メール: ${invoice.customer_email}`, {
    x: 50, y: height - 150,
    size: 12, font
  });

  page.drawText(`発行日: ${invoice.issue_date}`, {
    x: 350, y: height - 130,
    size: 12, font
  });
  page.drawText(`支払期限: ${invoice.due_date}`, {
    x: 350, y: height - 150,
    size: 12, font
  });

  page.drawLine({
    start: { x: 50, y: height - 170 },
    end: { x: width - 50, y: height - 170 },
    thickness: 1, color: rgb(0.8, 0.8, 0.8)
  });

  page.drawText('品目', { x: 50, y: height - 200, size: 11, font });
  page.drawText('数量', { x: 300, y: height - 200, size: 11, font });
  page.drawText('単価', { x: 380, y: height - 200, size: 11, font });
  page.drawText('金額', { x: 460, y: height - 200, size: 11, font });

  const items = invoice.items as { name: string; quantity: number; price: number }[];
  let y = height - 225;
  for (const item of items) {
    const amount = item.quantity * item.price;
    page.drawText(item.name, { x: 50, y, size: 11, font });
    page.drawText(String(item.quantity), { x: 300, y, size: 11, font });
    page.drawText(`¥${item.price.toLocaleString()}`, { x: 380, y, size: 11, font });
    page.drawText(`¥${amount.toLocaleString()}`, { x: 460, y, size: 11, font });
    y -= 25;
  }

  page.drawLine({
    start: { x: 350, y: y - 10 },
    end: { x: width - 50, y: y - 10 },
    thickness: 1, color: rgb(0.8, 0.8, 0.8)
  });

  const tax = Math.floor(invoice.total * 0.1);
  const totalWithTax = invoice.total + tax;
  // Stripe決済リンクを作成
const Stripe = require('stripe');
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const paymentLink = await stripe.paymentLinks.create({
  line_items: [
    {
      price_data: {
        currency: 'jpy',
        product_data: {
          name: `${invoice.company_name}様 ご請求`,
        },
        unit_amount: totalWithTax,
      },
      quantity: 1,
    },
  ],
});
  page.drawText('小計:', { x: 370, y: y - 30, size: 11, font });
  page.drawText(`¥${invoice.total.toLocaleString()}`, { x: 460, y: y - 30, size: 11, font });
  page.drawText('消費税(10%):', { x: 340, y: y - 50, size: 11, font });
  page.drawText(`¥${tax.toLocaleString()}`, { x: 460, y: y - 50, size: 11, font });
  page.drawText('合計:', { x: 370, y: y - 75, size: 12, font });
  page.drawText(`¥${totalWithTax.toLocaleString()}`, { x: 460, y: y - 75, size: 12, font });
  // 決済リンクをPDFに追加
page.drawText('カードでお支払いはこちらから：', { x: 50, y: y - 220, size: 11, font });
  const linkText = 'カード決済はこちら（クリック）';
  const linkY = y - 242;
  page.drawText(linkText, { x: 50, y: linkY, size: 12, font, color: rgb(0, 0, 0.8) });
  const linkWidth = font.widthOfTextAtSize(linkText, 12);
  page.drawLine({ start: { x: 50, y: linkY - 2 }, end: { x: 50 + linkWidth, y: linkY - 2 }, thickness: 0.8, color: rgb(0, 0, 0.8) });
  const linkAnnot = pdfDoc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: [50, linkY - 4, 50 + linkWidth, linkY + 12],
    Border: [0, 0, 0],
    H: 'N',
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(paymentLink.url) },
  });
  page.node.addAnnot(pdfDoc.context.register(linkAnnot));
  page.drawText(paymentLink.url, { x: 50, y: linkY - 18, size: 7, font: englishFont, color: rgb(0.4, 0.4, 0.4) });
// 振込先
  page.drawLine({
    start: { x: 50, y: y - 100 },
    end: { x: width - 50, y: y - 100 },
    thickness: 1, color: rgb(0.8, 0.8, 0.8)
  });
  page.drawText('【振込先】', { x: 50, y: y - 120, size: 12, font });
   const bankLines = (process.env.BANK_INFO || '').split('|').map((s) => s.trim()).filter(Boolean).slice(0, 4);
  bankLines.forEach((line, i) => {
    page.drawText(line, { x: 50, y: y - 140 - i * 18, size: 11, font });
  });

  const pdfBytes = await pdfDoc.save();

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    }
  });

  await transporter.sendMail({
    from: process.env.GMAIL_USER,
    to: invoice.customer_email,
    subject: `【請求書】${invoice.company_name} 様`,
    text: `${invoice.company_name} 様\n\n請求書を添付にてお送りします。\nご確認のほどよろしくお願いいたします。`,
    attachments: [{
      filename: `invoice_${invoice.id}.pdf`,
      content: Buffer.from(pdfBytes)
    }]
  });

  res.status(200).json({ success: true });
}