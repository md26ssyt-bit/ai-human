import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function Admin() {
  const router = useRouter();
  const [customers, setCustomers] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [vrmUrl, setVrmUrl] = useState("");
  const [password, setPassword] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [greeting, setGreeting] = useState("");
  const [staffList, setStaffList] = useState<any[]>([]);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState(""); 
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [voiceName, setVoiceName] = useState('ja-JP-Neural2-B');
  const [sheetId, setSheetId] = useState('');
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [invoiceCustomerId, setInvoiceCustomerId] = useState("");
  const [invoiceItems, setInvoiceItems] = useState([{ name: "", quantity: 1, price: 0 }]);
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [sendingInvoice, setSendingInvoice] = useState(false);
  const [adminOk, setAdminOk] = useState(false);
  useEffect(() => {
    const checkAdmin = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        router.push("/login");
        return;
      }
       const chk = await fetch('/api/staff?customer_id=00000000-0000-0000-0000-000000000000', {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      if (chk.status === 401 || chk.status === 403) {
        router.push("/login");
        return;
      }
        setAdminOk(true);
      fetchCustomers();
    };
    checkAdmin();
  }, []);

  const fetchCustomers = async () => {
    const { data } = await supabase.from("customers").select("*");
    if (data) setCustomers(data);
  };

   const authHeaders = async (): Promise<Record<string, string>> => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token || '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchStaff = async (customerId: string) => {
       const res = await fetch(`/api/staff?customer_id=${customerId}`, { headers: await authHeaders() });
    const { data } = await res.json();
    if (data) setStaffList(data);
  };

  const addCustomer = async () => {
       const addRes = await fetch('/api/admin-customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({
        email,
        password,
        company_name: companyName,
        prompt,
        vrm_url: vrmUrl,
        notify_email: notifyEmail,
        greeting: greeting,
        voice_name: voiceName,
        sheet_id: sheetId,
      }),
    });
    if (!addRes.ok) {
      const j = await addRes.json().catch(() => ({}));
      alert('追加に失敗しました: ' + (j.error || addRes.status));
      return;
    }
    fetchCustomers();
    setEmail("");
    setCompanyName("");
    setPrompt("");
    setVrmUrl("");
    setPassword("");
    setNotifyEmail("");
  };

  const deleteCustomer = async (id: string, email: string) => {
      await fetch('/api/admin-customers', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ id }),
    });
    fetchCustomers();
  };
const createStatusAccount = async (customerId: string) => {
  const se = window.prompt('状態入力用のメールアドレス');
  if (!se) return;
  const sp = window.prompt('状態入力用のパスワード（8文字以上）');
  if (!sp) return;
  const r = await fetch('/api/admin-customers', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ id: customerId, status_email: se, status_password: sp }),
  });
  if (r.ok) {
    alert('状態用アカウントを作成しました');
    fetchCustomers();
  } else {
    const j = await r.json().catch(() => ({}));
    alert('作成に失敗しました: ' + (j.error || r.status));
  }
};
const updateCustomer = async () => {
  if (!editingCustomer) return;
   await fetch('/api/admin-customers', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({
      id: editingCustomer.id,
      company_name: editingCustomer.company_name,
      prompt: editingCustomer.prompt,
      vrm_url: editingCustomer.vrm_url,
      notify_email: editingCustomer.notify_email,
      greeting: editingCustomer.greeting,
      voice_name: editingCustomer.voice_name,
      sheet_id: editingCustomer.sheet_id,
    }),
  });
  setEditingCustomer(null);
  fetchCustomers();
};
  const addStaff = async () => {
    if (!selectedCustomerId || !staffName || !staffEmail) return;
    await fetch('/api/staff', {
      method: 'POST',
           headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({
        customer_id: selectedCustomerId,
        name: staffName,
        email: staffEmail,
        phone: staffPhone, 
      }),
    });
    fetchStaff(selectedCustomerId);
    setStaffName("");
    setStaffEmail("");
    setStaffPhone(""); 
  };

  const deleteStaff = async (id: string) => {
    await fetch('/api/staff', {
      method: 'DELETE',
           headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: JSON.stringify({ id }),
    });
    if (selectedCustomerId) fetchStaff(selectedCustomerId);
  };
const addUsageItem = async () => {
  if (!invoiceCustomerId) return alert("会社を選んでください");
  if (!issueDate) return alert("先に発行日を入れてください（対象月は、発行日の前の月です）");
  const d = new Date(issueDate + "T00:00:00");
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  const last = new Date(y, m, 0).getDate();
  const res = await fetch(`/api/admin-usage?customer_id=${invoiceCustomerId}&ym=${ym}`, { headers: await authHeaders() });
  if (!res.ok) return alert("件数の取得に失敗しました");
  const j = await res.json();
  const cnt = Number(j.cnt) || 0;
  const units = Math.max(1, Math.ceil(cnt / 1000));
  const name = `従量分 対応数${cnt.toLocaleString()}件（${m}/1〜${m}/${last}）`;
  const row = { name, quantity: units, price: 10000 };
  const blank = invoiceItems.length === 1 && !invoiceItems[0].name && invoiceItems[0].price === 0;
  setInvoiceItems(blank ? [row] : [...invoiceItems, row]);
};  
const sendInvoice = async () => {
  if (!invoiceCustomerId) return alert("会社を選んでください");
  const customer = customers.find(c => c.id === invoiceCustomerId);
  if (!customer) return;

  const total = invoiceItems.reduce((sum, item) => sum + item.quantity * item.price, 0);
  console.log("inserting invoice...");
   const invRes = await fetch('/api/admin-invoice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({
      customer_email: customer.email,
      company_name: customer.company_name,
      items: invoiceItems,
      total,
      issue_date: issueDate,
      due_date: dueDate,
    }),
  });
  const invJson = await invRes.json().catch(() => ({}));
  const invoice = invRes.ok && invJson.id ? { id: invJson.id } : null;
  const error = invRes.ok ? null : invJson.error;
  console.log("invoice:", invoice, "error:", error);
  if (error || !invoice) return alert("請求書の作成に失敗しました");

  setSendingInvoice(true);
  const res = await fetch("/api/send-invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ invoiceId: invoice.id }),
  });

  setSendingInvoice(false);
  if (res.ok) {
    alert("請求書を送信しました！");
    setInvoiceItems([{ name: "", quantity: 1, price: 0 }]);
    setIssueDate("");
    setDueDate("");
  } else {
    alert("送信に失敗しました");
  }
};
    if (!adminOk) return null;
    return (
    <div style={{ padding: "40px", maxWidth: "800px", margin: "0 auto", position: "relative" }}>
      {/* ログアウトボタン */}
      <button
        onClick={async () => {
          await supabase.auth.signOut();
          router.push("/login");
        }}
        style={{
          position: "absolute",
          top: "16px",
          right: "16px",
          padding: "8px 16px",
          background: "black",
          color: "white",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer"
        }}
      >
        ログアウト
      </button>

      <h1>管理画面</h1>

      <h2>お客様を追加</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "40px" }}>
        <input placeholder="メールアドレス" value={email} onChange={e => setEmail(e.target.value)} style={{ padding: "8px" }} />
        <input placeholder="パスワード" value={password} onChange={e => setPassword(e.target.value)} style={{ padding: "8px" }} />
        <input placeholder="会社名" value={companyName} onChange={e => setCompanyName(e.target.value)} style={{ padding: "8px" }} />
        <textarea placeholder="AIへの指示文（プロンプト）" value={prompt} onChange={e => setPrompt(e.target.value)} style={{ padding: "8px", height: "100px" }} />
        <input placeholder="VRMファイルのURL" value={vrmUrl} onChange={e => setVrmUrl(e.target.value)} style={{ padding: "8px" }} />
        <input placeholder="通知先メールアドレス" value={notifyEmail} onChange={e => setNotifyEmail(e.target.value)} style={{ padding: "8px" }} />
        <input placeholder="最初の挨拶文" value={greeting} onChange={e => setGreeting(e.target.value)} style={{ padding: "8px" }}/>
         <input placeholder="Google Sheets ID" value={sheetId} onChange={e => setSheetId(e.target.value)} style={{ padding: "8px" }} />
        <select value={voiceName} onChange={e => setVoiceName(e.target.value)} style={{ padding: "8px" }}>
        <option value="ja-JP-Neural2-B">女性A（落ち着いた）</option>
        <option value="ja-JP-Neural2-C">男性A（低め）</option>
        <option value="ja-JP-Neural2-D">男性B（明るい）</option>
        <option value="ja-JP-Neural2-F">女性B（明るい）</option>
        <option value="ja-JP-Wavenet-A">女性C（自然）</option>
        <option value="ja-JP-Wavenet-B">男性C（自然）</option>
</select>
        <button onClick={addCustomer} style={{ padding: "10px", background: "black", color: "white", cursor: "pointer" }}>
          追加する
        </button>
      </div>

      <h2>お客様一覧</h2>
{editingCustomer && (
  <div style={{ background: "#f9f9f9", padding: "20px", marginBottom: "20px", border: "1px solid #ddd" }}>
    <h3>編集中：{editingCustomer.email}</h3>
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <input placeholder="会社名" value={editingCustomer.company_name || ''} onChange={e => setEditingCustomer({...editingCustomer, company_name: e.target.value})} style={{ padding: "8px" }} />
      <textarea placeholder="プロンプト" value={editingCustomer.prompt || ''} onChange={e => setEditingCustomer({...editingCustomer, prompt: e.target.value})} style={{ padding: "8px", height: "100px" }} />
      <input placeholder="VRM URL" value={editingCustomer.vrm_url || ''} onChange={e => setEditingCustomer({...editingCustomer, vrm_url: e.target.value})} style={{ padding: "8px" }} />
      <input placeholder="通知先メール" value={editingCustomer.notify_email || ''} onChange={e => setEditingCustomer({...editingCustomer, notify_email: e.target.value})} style={{ padding: "8px" }} />
      <input placeholder="挨拶文" value={editingCustomer.greeting || ''} onChange={e => setEditingCustomer({...editingCustomer, greeting: e.target.value})} style={{ padding: "8px" }} />
      <input placeholder="Google Sheets ID" value={editingCustomer.sheet_id || ''} onChange={e => setEditingCustomer({...editingCustomer, sheet_id: e.target.value})} style={{ padding: "8px" }} />
      <select value={editingCustomer.voice_name || 'ja-JP-Neural2-B'} onChange={e => setEditingCustomer({...editingCustomer, voice_name: e.target.value})} style={{ padding: "8px" }}>
        <option value="ja-JP-Neural2-B">女性A（落ち着いた）</option>
        <option value="ja-JP-Neural2-C">男性A（低め）</option>
        <option value="ja-JP-Neural2-D">男性B（明るい）</option>
        <option value="ja-JP-Neural2-F">女性B（明るい）</option>
        <option value="ja-JP-Wavenet-A">女性C（自然）</option>
        <option value="ja-JP-Wavenet-B">男性C（自然）</option>
      </select>
      <div style={{ display: "flex", gap: "10px" }}>
        <button onClick={updateCustomer} style={{ padding: "10px", background: "black", color: "white", cursor: "pointer" }}>保存</button>
        <button onClick={() => setEditingCustomer(null)} style={{ padding: "10px", background: "#666", color: "white", cursor: "pointer" }}>キャンセル</button>
      </div>
    </div>
  </div>
)}
<table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "40px" }}>
  <thead>
    <tr style={{ background: "#f0f0f0" }}>
      <th style={{ padding: "8px", border: "1px solid #ddd" }}>メール</th>
      <th style={{ padding: "8px", border: "1px solid #ddd" }}>会社名</th>
      <th style={{ padding: "8px", border: "1px solid #ddd" }}>操作</th>
    </tr>
  </thead>
  <tbody>
    {customers.map(customer => (
      <tr key={customer.id}>
        <td style={{ padding: "8px", border: "1px solid #ddd" }}>{customer.email}</td>
        <td style={{ padding: "8px", border: "1px solid #ddd" }}>{customer.company_name}</td>
        <td style={{ padding: "8px", border: "1px solid #ddd" }}>
          <button onClick={() => setEditingCustomer(customer)} style={{ padding: "4px 8px", background: "blue", color: "white", cursor: "pointer", marginRight: "4px" }}>
            編集
          </button>
          <button onClick={() => createStatusAccount(customer.id)} style={{ padding: "4px 8px", background: "#2563eb", color: "white", cursor: "pointer", marginRight: "4px" }}>状態用アカウント</button>
          <button onClick={() => deleteCustomer(customer.id, customer.email)} style={{ padding: "4px 8px", background: "red", color: "white", cursor: "pointer" }}>
            削除
          </button>
        </td>
      </tr>
    ))}
  </tbody>
</table>

      <h2>担当者を追加</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "40px" }}>
        <select
          value={selectedCustomerId}
          onChange={e => {
            setSelectedCustomerId(e.target.value);
            fetchStaff(e.target.value);
          }}
          style={{ padding: "8px" }}
        >
          <option value="">会社を選んでください</option>
          {customers.map(customer => (
            <option key={customer.id} value={customer.id}>
              {customer.company_name}
            </option>
          ))}
        </select>
        <input placeholder="担当者の名前" value={staffName} onChange={e => setStaffName(e.target.value)} style={{ padding: "8px" }} />
        <input placeholder="担当者のメールアドレス" value={staffEmail} onChange={e => setStaffEmail(e.target.value)} style={{ padding: "8px" }} />
        <input placeholder="担当者の電話番号" value={staffPhone} onChange={e => setStaffPhone(e.target.value)} style={{ padding: "8px" }} />
        <button onClick={addStaff} style={{ padding: "10px", background: "black", color: "white", cursor: "pointer" }}>
          担当者を追加する
        </button>
      </div>

      <h2>担当者一覧</h2>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#f0f0f0" }}>
            <th style={{ padding: "8px", border: "1px solid #ddd" }}>名前</th>
            <th style={{ padding: "8px", border: "1px solid #ddd" }}>メール</th>
            <th style={{ padding: "8px", border: "1px solid #ddd" }}>操作</th>
          </tr>
        </thead>
        <tbody>
          {staffList.map(staff => (
            <tr key={staff.id}>
              <td style={{ padding: "8px", border: "1px solid #ddd" }}>{staff.name}</td>
              <td style={{ padding: "8px", border: "1px solid #ddd" }}>{staff.email}</td>
              <td style={{ padding: "8px", border: "1px solid #ddd" }}>
                <button onClick={() => deleteStaff(staff.id)} style={{ padding: "4px 8px", background: "red", color: "white", cursor: "pointer" }}>
                  削除
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>請求書を送る</h2>
<div style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "40px" }}>
  <select
    value={invoiceCustomerId}
    onChange={e => setInvoiceCustomerId(e.target.value)}
    style={{ padding: "8px" }}
  >
    <option value="">会社を選んでください</option>
    {customers.map(customer => (
      <option key={customer.id} value={customer.id}>
        {customer.company_name}
      </option>
    ))}
  </select>

  <input
    type="date"
    placeholder="発行日"
    value={issueDate}
    onChange={e => setIssueDate(e.target.value)}
    style={{ padding: "8px" }}
  />
  <input
    type="date"
    placeholder="支払期限"
    value={dueDate}
    onChange={e => setDueDate(e.target.value)}
    style={{ padding: "8px" }}
  />

  <h3>品目</h3>
  {invoiceItems.map((item, index) => (
    <div key={index} style={{ display: "flex", gap: "8px" }}>
      <input
        placeholder="品目名"
        value={item.name}
        onChange={e => {
          const updated = [...invoiceItems];
          updated[index].name = e.target.value;
          setInvoiceItems(updated);
        }}
        style={{ padding: "8px", flex: 2 }}
      />
      <input
        type="number"
        placeholder="数量"
        value={item.quantity}
        onChange={e => {
          const updated = [...invoiceItems];
          updated[index].quantity = Number(e.target.value);
          setInvoiceItems(updated);
        }}
        style={{ padding: "8px", flex: 1 }}
      />
      <input
        type="number"
        placeholder="単価"
        value={item.price}
        onChange={e => {
          const updated = [...invoiceItems];
          updated[index].price = Number(e.target.value);
          setInvoiceItems(updated);
        }}
        style={{ padding: "8px", flex: 1 }}
      />
      <button
        onClick={() => setInvoiceItems(invoiceItems.filter((_, i) => i !== index))}
        style={{ padding: "8px", background: "red", color: "white", cursor: "pointer" }}
      >
        削除
      </button>
    </div>
  ))}

    <button onClick={addUsageItem} style={{ padding: "8px 12px", marginRight: "8px", background: "#16a34a", color: "white", cursor: "pointer" }}>従量分を自動入力（対象月：発行日の前月）</button>  <button
    onClick={() => setInvoiceItems([...invoiceItems, { name: "", quantity: 1, price: 0 }])}
    style={{ padding: "8px", background: "#555", color: "white", cursor: "pointer" }}
  >
    ＋ 品目を追加
  </button>

  <button
    onClick={sendInvoice}
    disabled={sendingInvoice}
    style={{ padding: "10px", background: "black", color: "white", cursor: "pointer" }}
  >
    {sendingInvoice ? "送信中..." : "請求書を送信する"}
  </button>
</div>
    </div>
  );
}
