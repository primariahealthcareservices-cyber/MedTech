import { useEffect, useMemo, useState } from 'react';
import axiosClient, { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency } from '../../utils/format';

/* ------------------------------------------------------------------ */
/* Company details (shown on every invoice)                            */
/* ------------------------------------------------------------------ */
const COMPANY = {
  name: 'PRIMARIA HEALTHCARE SERVICES PVT LTD',
  address: '5/8 Brodipet, Next to Jain Electricals, Guntur - Andhra Pradesh - 522002',
  mobile: '+91 8121222570',
  email: 'info@primariacare.com',
  gstin: '37AAQCP0312B1ZT',
  bank: {
    holder: 'Primaria Healthcare Services Pvt Ltd',
    bank: 'ICICI Bank',
    account: '438005001022',
    branchIfsc: 'Guntur, ICIC0004380',
  },
};

const LOGO_SRC = '/primaria%20(1).png';

/* ------------------------------------------------------------------ */
/* Logged-in user's role                                               */
/* ------------------------------------------------------------------ */
const getUserRole = () => {
  try {
    const read = (key) => localStorage.getItem(key) || sessionStorage.getItem(key);

    let role = JSON.parse(read('user') || 'null')?.role;

    // Fallback: read the role from the JWT
    if (!role) {
      const token = read('token') || read('access_token');
      if (token) {
        const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        role = JSON.parse(atob(payload)).role;
      }
    }

    return String(role?.name || role || '').toLowerCase();
  } catch {
    return '';
  }
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const money = (v) => Number(v || 0).toFixed(2);
const inr = (v) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupee = (v) => `₹${Number(v || 0).toFixed(2)}`;

const itemTotal = (it) => {
  const stored = Number(it.line_total || 0);
  if (stored > 0) return stored;
  const qty = Number(it.quantity || 0);
  const unit = Number(it.unit_price || 0);
  const pct = Math.min(100, Math.max(0, Number(it.discount_pct || 0)));
  return Math.max(0, qty * unit * (1 - pct / 100));
};

// 2026-11-27 -> 27-11-2026
const formatDay = (d) => (d ? d.split('-').reverse().join('-') : '—');
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : '—');
const fmtInvDate = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${dt.getFullYear()}`;
};

// Number to words
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const twoDigits = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`);
const threeDigits = (n) => {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
};
const intToWords = (n) => {
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${intToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  return parts.join(' ');
};
const amountInWords = (value) => {
  const total = Math.round(Number(value || 0) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;
  let words = `INR ${intToWords(rupees)} Rupees`;
  if (paise) words += ` and ${twoDigits(paise)} Paise`;
  return `${words} Only`;
};

function buildInvoice(q, defaultGst) {
  const lines = (q.items || []).map((it, i) => {
    const gstRate = Number(it.gst_rate) > 0 ? Number(it.gst_rate) : Number(defaultGst || 0);
    const taxable = itemTotal(it);
    const qty = Number(it.quantity || 0);
    const gross = qty * Number(it.unit_price || 0);
    return {
      sl: i + 1,
      name: it.product_name || '—',
      spec: it.specification || '',
      hsn: it.hsn_code || it.hsn || '-',
      qty,
      rate: qty > 0 ? taxable / qty : Number(it.unit_price || 0),
      listRate: Number(it.unit_price || 0),
      discPct: Number(it.discount_pct || 0),
      gross,
      taxable,
      gstRate,
      tax: (taxable * gstRate) / 100,
    };
  });

  const taxableTotal = lines.reduce((s, l) => s + l.taxable, 0);
  const taxTotal = lines.reduce((s, l) => s + l.tax, 0);
  const cgstTotal = taxTotal / 2;
  const sgstTotal = taxTotal / 2;
  const additional = Number(q.additional_charges || 0);
  const grand = taxableTotal + taxTotal + additional;
  const qtyTotal = lines.reduce((s, l) => s + l.qty, 0);

  const groups = new Map();
  lines.forEach((l) => {
    const key = `${l.hsn}|${l.gstRate}`;
    if (!groups.has(key)) groups.set(key, { hsn: l.hsn, rate: l.gstRate, taxable: 0, tax: 0 });
    const g = groups.get(key);
    g.taxable += l.taxable;
    g.tax += l.tax;
  });

  return { lines, taxableTotal, taxTotal, cgstTotal, sgstTotal, additional, grand, qtyTotal, groups: Array.from(groups.values()) };
}

function InvoiceTemplate({ q, gst }) {
  const inv = buildInvoice(q, gst);

  const party = (
    <>
      <div style={{ marginTop: 6 }}>Name:</div>
      <div>{q.customer_name || '—'}</div>
      <div>Address: {q.customer_address || '—'}</div>
      <div>Ph No: {q.customer_phone || '—'} &nbsp; GSTIN: {q.customer_gstin || '—'}</div>
    </>
  );

  return (
    <div id="invoice-print">
      <h2>Tax Invoice</h2>
      <table>
        <colgroup><col style={{ width: '52%' }} /><col style={{ width: '48%' }} /></colgroup>
        <tbody>
          <tr>
            <td style={{ padding: 0 }}>
              <div style={{ padding: '5px' }}>
                <img src={LOGO_SRC} alt="Primaria Health Care" className="logo" />
                <div className="b">{COMPANY.name}</div>
                <div>{COMPANY.address}</div>
                <div>Mobile : {COMPANY.mobile}</div>
                <div>Email : {COMPANY.email}</div>
                <div>GSTIN : {COMPANY.gstin}</div>
              </div>
            </td>
            <td rowSpan={3} style={{ padding: 0, verticalAlign: 'top' }}>
              <table style={{ border: 'none' }}>
                <tbody>
                  {[
                    ['Invoice No', q.number],
                    ['Dated', fmtInvDate(q.quotation_date || q.created_at)],
                    ['Delivery Note', ''],
                    ['Mode/Terms of Payment', ''],
                    ['Reference No & Date', ''],
                    ['Other References', q.notes || ''],
                    ['Buyers Order No', ''],
                    ['Dated', '', 'd2'],
                    ['Dispatch Doc No', ''],
                    ['Delivery Note Date', ''],
                    ['Dispatched Through', ''],
                    ['Destination', ''],
                    ['Vessel/Flight No', ''],
                    ['Place of Receipt by Shipper', ''],
                    ['City/Port of Loading', ''],
                    ['City/Port of Discharge', ''],
                    ['Terms of Delivery', ''],
                  ].map(([l, v, k]) => (
                    <tr key={k || l}>
                      <td className="b" style={{ width: '58%', borderLeft: 'none' }}>{l}</td>
                      <td style={{ borderRight: 'none' }}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </td>
          </tr>
          <tr><td style={{ height: 90 }}><div className="b">Consignee (Ship to)</div>{party}</td></tr>
          <tr><td style={{ height: 90 }}><div className="b">Buyer (Bill to)</div>{party}</td></tr>
        </tbody>
      </table>

      <table className="items" style={{ marginTop: -1 }}>
        <colgroup><col style={{ width: '5%' }} /><col style={{ width: '37%' }} /><col style={{ width: '10%' }} /><col style={{ width: '9%' }} /><col style={{ width: '13%' }} /><col style={{ width: '7%' }} /><col style={{ width: '19%' }} /></colgroup>
        <thead><tr><th className="c">Sl No</th><th className="c">Description of Goods</th><th className="c">HSN/SAC</th><th className="c">Quantity</th><th className="c">Rate</th><th className="c">Per</th><th className="c">Amount</th></tr></thead>
        <tbody>
          {inv.lines.map((l) => (
            <tr key={l.sl}>
              <td className="c">{l.sl}</td>
              <td>{l.name}{l.spec && <div style={{ fontSize: 10, color: '#333' }}>{l.spec}</div>}{l.discPct > 0 && <div style={{ fontSize: 10, color: '#333' }}>(List {inr(l.listRate)} less {l.discPct}% discount)</div>}</td>
              <td className="c">{l.hsn}</td><td className="c">{l.qty}</td><td className="r">{inr(l.rate)}</td><td className="c">Pcs</td><td className="r">{inr(l.taxable)}</td>
            </tr>
          ))}
          {inv.lines.length === 0 && <tr><td colSpan={7} className="c">No items.</td></tr>}
          {inv.additional > 0 && <tr><td></td><td>Additional Charges</td><td></td><td></td><td></td><td></td><td className="r">{inr(inv.additional)}</td></tr>}
          <tr><td></td><td>Output CGST</td><td></td><td></td><td></td><td></td><td className="r">{rupee(inv.cgstTotal)}</td></tr>
          <tr><td></td><td>Output SGST</td><td></td><td></td><td></td><td></td><td className="r">{rupee(inv.sgstTotal)}</td></tr>
          <tr><td colSpan={3} className="b">Total</td><td className="c b">{inv.qtyTotal} Packs</td><td></td><td></td><td className="r b">₹{inr(inv.grand)}</td></tr>
          <tr><td colSpan={7}><span className="b">Amount Chargeable (in words)</span> &nbsp; E.&amp;O.E<div className="b">{amountInWords(inv.grand)}</div></td></tr>
        </tbody>
      </table>

      <table style={{ marginTop: -1 }}>
        <colgroup><col style={{ width: '14%' }} /><col style={{ width: '20%' }} /><col style={{ width: '9%' }} /><col style={{ width: '16%' }} /><col style={{ width: '9%' }} /><col style={{ width: '16%' }} /><col style={{ width: '16%' }} /></colgroup>
        <thead>
          <tr><th rowSpan={2} className="c">HSN/SAC</th><th rowSpan={2} className="c">Taxable Value</th><th colSpan={2} className="c">CGST</th><th colSpan={2} className="c">SGST /UTGST</th><th rowSpan={2} className="c">Total Tax Amount</th></tr>
          <tr><th className="c">Rate</th><th className="c">Amount</th><th className="c">Rate</th><th className="c">Amount</th></tr>
        </thead>
        <tbody>
          {inv.groups.map((g) => (
            <tr key={`${g.hsn}-${g.rate}`}>
              <td>{g.hsn}</td><td className="r">{inr(g.taxable)}</td><td className="c">{g.rate / 2}%</td><td className="r">{rupee(g.tax / 2)}</td><td className="c">{g.rate / 2}%</td><td className="r">{rupee(g.tax / 2)}</td><td className="r">{money(g.tax)}</td>
            </tr>
          ))}
          <tr className="b"><td className="b">Total</td><td className="r b">{inr(inv.taxableTotal)}</td><td></td><td className="r b">{rupee(inv.cgstTotal)}</td><td></td><td className="r b">{rupee(inv.sgstTotal)}</td><td className="r b">{money(inv.taxTotal)}</td></tr>
          <tr><td colSpan={7}>Tax Amount (in words) : <span className="b">{amountInWords(inv.taxTotal)}</span></td></tr>
        </tbody>
      </table>

      <table style={{ marginTop: -1 }}>
        <colgroup><col style={{ width: '50%' }} /><col style={{ width: '50%' }} /></colgroup>
        <tbody>
          <tr>
            <td rowSpan={2} style={{ height: 150 }}><div className="b">Declaration :</div><div style={{ marginTop: 14 }}>We Declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</div></td>
            <td>
              <div className="b">Company&apos;s Bank Details</div>
              <div style={{ marginTop: 10 }}>A/c Holder&apos;s Name : {COMPANY.bank.holder}</div>
              <div>Bank Name : {COMPANY.bank.bank}</div>
              <div>A/c No : {COMPANY.bank.account}</div>
              <div>Branch &amp; IFS Code : {COMPANY.bank.branchIfsc}</div>
            </td>
          </tr>
          <tr><td className="c" style={{ height: 70 }}><div>Authorized Signature</div><div className="b" style={{ marginTop: 22 }}>Primaria Healthcare</div></td></tr>
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function QuotationInvoice() {
  // Admin and Lead see all tabs; Sales sees only Customers
  const [role] = useState(getUserRole);
  const canSeeSuppliers = role === 'admin' || role === 'lead';

  const [quotations, setQuotations] = useState([]);
  const [products, setProducts] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [distributors, setDistributors] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [activeTab, setActiveTab] = useState('customers');
  const [selectedKey, setSelectedKey] = useState('');

  // Purchase history of the selected manufacturer / distributor
  const [history, setHistory] = useState({ key: '', rows: [], error: '' });

  // MODAL STATES
  const [viewingQuotation, setViewingQuotation] = useState(null);
  const [defaultGst, setDefaultGst] = useState(18);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const empty = { data: [] };
        const get = (url) => axiosClient.get(url).catch(() => empty);

        // Supplier data is requested only for Admin and Lead
        const [qRes, pRes, mRes, dRes] = await Promise.all([
          get('/quotations'),
          canSeeSuppliers ? get('/products') : empty,
          canSeeSuppliers ? get('/manufacturers') : empty,
          canSeeSuppliers ? get('/distributors') : empty,
        ]);

        if (!cancelled) {
          const qData = qRes.data;
          setQuotations(Array.isArray(qData) ? qData : qData?.quotations || []);

          const pData = pRes.data;
          setProducts(Array.isArray(pData) ? pData : pData?.products || []);

          const mData = mRes.data;
          setManufacturers(Array.isArray(mData) ? mData : mData?.manufacturers || []);

          const dData = dRes.data;
          setDistributors(Array.isArray(dData) ? dData : dData?.distributors || []);
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [canSeeSuppliers]);

  useEffect(() => {
    setSelectedKey('');
    setSearch('');
  }, [activeTab]);

  // Grouping Logic
  const groupedData = useMemo(() => {
    const map = new Map();

    if (activeTab === 'customers') {
      quotations.forEach((q) => {
        const key = q.customer_id ? `id-${q.customer_id}` : `name-${q.customer_name || 'unknown'}`;
        if (!map.has(key)) {
          map.set(key, { key, id: q.customer_id, name: q.customer_name || 'Unknown customer', phone: q.customer_phone || '', address: q.customer_address || '', quotations: [], products: [] });
        }
        const c = map.get(key);
        if (!c.phone && q.customer_phone) c.phone = q.customer_phone;
        if (!c.address && q.customer_address) c.address = q.customer_address;
        c.quotations.push(q);
      });
    } else if (activeTab === 'manufacturers' || activeTab === 'distributors') {
      const isMfg = activeTab === 'manufacturers';
      const partiesList = isMfg ? manufacturers : distributors;

      partiesList.forEach((party) => {
        // Get products for this party
        const partyProducts = products.filter((p) => (isMfg ? p.manufacturer_id : p.distributor_id) === party.id);

        // Get quotations that contain at least one product belonging to this party
        const relatedQuotes = quotations.filter((q) => {
          return (q.items || []).some((item) => {
            const prod = products.find((p) => p.id === item.product_id);
            if (!prod) return false;
            return isMfg ? prod.manufacturer_id === party.id : prod.distributor_id === party.id;
          });
        });

        if (partyProducts.length > 0 || relatedQuotes.length > 0) {
          map.set(`party-${party.id}`, {
            key: `party-${party.id}`,
            id: party.id,
            name: party.company_name,
            phone: party.mobile || '',
            address: party.address || '',
            quotations: relatedQuotes,
            products: partyProducts,
          });
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [quotations, products, manufacturers, distributors, activeTab]);

  const filtered = groupedData.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(search.toLowerCase()));
  const selected = groupedData.find((c) => c.key === selectedKey) || null;

  const handleDownloadQuotation = async (q) => {
    try {
      const res = await axiosClient.get(`/quotations/${q.id}/file`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = q.file_name || 'quotation-file';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Could not download the file.');
    }
  };

  const supplierType = activeTab === 'manufacturers' ? 'manufacturer' : 'distributor';
  const supplierId = activeTab !== 'customers' ? selected?.id : undefined;
  const historyKey = supplierId ? `${supplierType}-${supplierId}` : '';
  const historyLoading = history.key !== historyKey;

  useEffect(() => {
    if (!supplierId) return undefined;
    let cancelled = false;
    const key = `${supplierType}-${supplierId}`;
    setError('');
    (async () => {
      try {
        const res = await axiosClient.get('/inventory/purchases-by-supplier', {
          params: { type: supplierType, id: supplierId },
        });
        if (!cancelled) setHistory({ key, rows: res.data, error: '' });
      } catch (err) {
        if (!cancelled) setHistory({ key, rows: [], error: getErrorMessage(err) });
      }
    })();
    return () => { cancelled = true; };
  }, [supplierType, supplierId]);

  // Fetch through axiosClient so the Authorization header is sent
  const handleViewPurchaseFile = async (file) => {
    setError('');
    // Open the tab right on click, otherwise the popup blocker may stop it
    const tab = window.open('', '_blank');

    try {
      const res = await axiosClient.get(`/inventory/purchases/${file.purchase_id}/invoice-file`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);

      // PDFs and images can be previewed; other file types are downloaded
      const canPreview = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(res.data.type);

      if (canPreview && tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        tab?.close();
        const a = document.createElement('a');
        a.href = url;
        a.download = file.file_name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      // Give the browser time to load the file before freeing it
      setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } catch {
      tab?.close();
      setError('Could not open the invoice file.');
    }
  };

  if (loading) return <div className="page"><p>Loading…</p></div>;

  return (
    <div className="page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Invoice</h1>
        <div className="btn-group">
          {canSeeSuppliers && (
            <>
              <button className={activeTab === 'manufacturers' ? 'btn-primary' : 'btn-secondary'} onClick={() => setActiveTab('manufacturers')}>Manufacturers</button>
              <button className={activeTab === 'distributors' ? 'btn-primary' : 'btn-secondary'} onClick={() => setActiveTab('distributors')}>Distributors</button>
            </>
          )}
          <button className={activeTab === 'customers' ? 'btn-primary' : 'btn-secondary'} onClick={() => setActiveTab('customers')}>Customers</button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="qi-layout">
        <div className="card">
          <h3 className="qi-heading">
            {activeTab === 'manufacturers' ? 'Manufacturers' : activeTab === 'distributors' ? 'Distributors' : 'Customers'} ({groupedData.length})
          </h3>
          <input type="text" placeholder={`Search ${activeTab}…`} value={search} onChange={(e) => setSearch(e.target.value)} className="qi-search" />

          {filtered.length === 0 ? (
            <p className="text-muted">No records found.</p>
          ) : (
            <div className="qi-customer-list">
              {filtered.map((c) => (
                <button key={c.key} onClick={() => setSelectedKey(c.key)} className={`qi-customer${selectedKey === c.key ? ' active' : ''}`}>
                  <div className="qi-customer-name">{c.name}</div>
                  <small>
                    {c.phone || '—'} · {c.quotations.length} quotation{c.quotations.length !== 1 ? 's' : ''}
                    {c.products?.length > 0 && ` · ${c.products.length} products`}
                  </small>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          {!selected ? (
            <p className="text-muted">Select a {activeTab.slice(0, -1)} to see their details.</p>
          ) : (
            <>
              <h3 className="qi-heading">
                {activeTab === 'manufacturers' ? 'Manufacturer' : activeTab === 'distributors' ? 'Distributor' : 'Customer'} Details
              </h3>
              <div className="form-row"><label>Name:</label><input type="text" value={selected.name} readOnly /></div>
              <div className="form-row"><label>Mobile:</label><input type="text" value={selected.phone || '—'} readOnly /></div>
              <div className="form-row"><label>Address:</label><input type="text" value={selected.address || '—'} readOnly /></div>

              {/* IF MFG / DIST: SHOW PURCHASE HISTORY */}
              {activeTab !== 'customers' && (
                <>
                  <h3 className="qi-heading qi-heading-gap">
                    Purchases{!historyLoading && !history.error && ` (${history.rows.length})`}
                  </h3>
                  {historyLoading ? (
                    <p className="text-muted">Loading…</p>
                  ) : history.error ? (
                    <div className="alert-error">{history.error}</div>
                  ) : history.rows.length === 0 ? (
                    <p className="text-muted">No purchases found for this {supplierType}.</p>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>{supplierType === 'manufacturer' ? 'Manufacturer Name' : 'Distributor Name'}</th>
                            <th>Total Amount</th>
                            <th>Amount Paid</th>
                            <th>Balance Amount</th>
                            <th>Invoice File</th>
                          </tr>
                        </thead>
                        <tbody>
                          {history.rows.map((r) => (
                            <tr key={r.id}>
                              <td>{formatDay(r.purchase_date)}</td>
                              <td>{r.supplier_name || '—'}</td>
                              <td>{formatCurrency(r.total_amount)}</td>
                              <td>{formatCurrency(r.paid_amount)}</td>
                              <td className={r.balance_amount > 0 ? 'text-danger' : 'text-success'}>
                                {formatCurrency(r.balance_amount)}
                              </td>
                              <td>
                                {r.invoice_files.length === 0
                                  ? '—'
                                  : r.invoice_files.map((file) => (
                                    <button
                                      key={file.purchase_id}
                                      type="button"
                                      className="btn-primary btn-sm"
                                      title={file.file_name}
                                      onClick={() => handleViewPurchaseFile(file)}
                                    >
                                      View
                                    </button>
                                  ))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}

              {/* IF CUSTOMER: SHOW SAVED QUOTATIONS */}
              {activeTab === 'customers' && (
                <>
                  <h3 className="qi-heading qi-heading-gap">Saved Quotations ({selected.quotations.length})</h3>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Number</th>
                        <th>Date</th>
                        <th>Sales Person</th>
                        <th>Approved By</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {selected.quotations.map((q) => (
                        <tr key={q.id}>
                          <td>{q.number}</td>
                          <td>{fmtDate(q.created_at || q.quotation_date)}</td>
                          <td>{q.sales_person || '—'}</td>
                          <td>{q.approved_by || '—'}</td>
                          <td>{money(q.total)}</td>
                          <td>{q.status || '—'}</td>
                          <td>
                            <button className="btn-primary btn-sm" onClick={() => setViewingQuotation(q)}>
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* QUOTATION MODAL */}
      {viewingQuotation && (
        <div className="qi-overlay" onClick={() => setViewingQuotation(null)}>
          <div className="qi-modal" onClick={(e) => e.stopPropagation()}>
            <div className="qi-toolbar">
              <label className="qi-gst">
                Default GST %
                <input type="number" min="0" max="100" step="0.5" value={defaultGst} onChange={(e) => setDefaultGst(e.target.value)} />
              </label>
              <div className="btn-group">
                {viewingQuotation.has_file && (
                  <button className="btn-secondary btn-sm" onClick={() => handleDownloadQuotation(viewingQuotation)}>Download File</button>
                )}
                <button className="btn-primary btn-sm" onClick={() => window.print()}>Print / Save PDF</button>
                <button className="btn-secondary btn-sm" onClick={() => setViewingQuotation(null)}>✕ Close</button>
              </div>
            </div>
            <div className="qi-paper">
              <InvoiceTemplate q={viewingQuotation} gst={defaultGst} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}