import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell 
} from "recharts";
import { dashboardApi, salesApi, inventoryApi, productsApi } from "../../api";
import { Card, Stat, Table, Badge, Button } from "./ui.jsx";

const money = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val || 0);

const mockSalesData = [
  { name: "Mon", sales: 4000, purchases: 2400 }, { name: "Tue", sales: 3000, purchases: 1398 },
  { name: "Wed", sales: 2000, purchases: 9800 }, { name: "Thu", sales: 2780, purchases: 3908 },
  { name: "Fri", sales: 1890, purchases: 4800 }, { name: "Sat", sales: 2390, purchases: 3800 },
  { name: "Sun", sales: 3490, purchases: 4300 },
];

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444"];

export default function Dashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  
  const [stats, setStats] = useState({ today_sales: 0, today_profit: 0, low_stock: 0, expiring_soon: 0 });
  const [salesData, setSalesData] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [topMedicines, setTopMedicines] = useState([]);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [adminStatsRes, salesRes, alertsRes] = await Promise.all([
          dashboardApi.admin().catch(() => null),
          salesApi.list({ limit: 5 }).catch(() => []),
          inventoryApi.alerts().catch(() => [])
        ]);

        if (adminStatsRes) {
           setStats({
             today_sales: adminStatsRes.today_sales || 0,
             today_profit: adminStatsRes.today_profit || 0,
             low_stock: adminStatsRes.low_stock || 0,
             expiring_soon: adminStatsRes.expiring_soon || 0,
           });
           if (adminStatsRes.sales_chart) setSalesData(adminStatsRes.sales_chart);
           if (adminStatsRes.top_medicines) setTopMedicines(adminStatsRes.top_medicines);
        }

        if (Array.isArray(salesRes)) setRecentSales(salesRes.slice(0, 5));
        if (Array.isArray(alertsRes)) setLowStockItems(alertsRes.slice(0, 5));

      } catch (error) {
        console.error("Failed to load dashboard", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const recentSalesColumns = [
    { key: "invoice_no", label: "Invoice #", render: (r) => <span style={{ fontWeight: 600 }}>{r.invoice_no || r.id}</span> },
    { key: "customer_name", label: "Customer", render: (r) => r.customer_name || "Walk-in" },
    { key: "sale_date", label: "Date", render: (r) => new Date(r.sale_date || r.created_at).toLocaleTimeString("en-IN", { hour: '2-digit', minute: '2-digit' }) },
    { key: "payment_status", label: "Status", render: (r) => <Badge tone={r.payment_status === "paid" ? "success" : "warning"}>{(r.payment_status || "unpaid").toUpperCase()}</Badge> },
    { key: "total", label: "Amount", render: (r) => <span style={{ fontWeight: 600 }}>{money(r.total)}</span> },
  ];

  const lowStockColumns = [
    { key: "name", label: "Medicine", render: (r) => <span style={{ fontWeight: 600 }}>{r.name || r.medicine_name}</span> },
    { key: "category_name", label: "Category", render: (r) => r.category_name || "-" },
    { key: "stock", label: "In Stock", render: (r) => <span className="text-danger" style={{ fontWeight: 600 }}>{r.stock || r.qty || 0} {r.base_unit || "units"}</span> },
    { key: "reorder_level", label: "Reorder At", render: (r) => `${r.reorder_level || 0} ${r.base_unit || "units"}` },
  ];

  if (loading) return <div className="loading">Loading dashboard...</div>;

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard Overview</h1>
          <p className="text-muted">Here is what's happening at your pharmacy today.</p>
        </div>
        <button className="btn-primary" onClick={() => navigate("/pos")}>+ New Sale (POS)</button>
      </div>

      {/* Top Stats */}
      <div className="stat-grid">
        <Stat label="Today's Sales" value={money(stats.today_sales)} sub="Total revenue today" tone="success" />
        <Stat label="Today's Profit" value={money(stats.today_profit)} sub="Estimated margin today" tone="primary" />
        <Stat label="Low Stock Alerts" value={stats.low_stock} sub="Medicines below reorder level" tone="warning" />
        <Stat label="Expiring Soon" value={stats.expiring_soon} sub="Batches expiring within 90 days" tone="danger" />
      </div>

      {/* Charts Row */}
      <div className="flex" style={{ gap: '24px', marginBottom: '24px' }}>
        
        {/* Sales Chart */}
        <div className="card" style={{ flex: 2 }}>
          <h3 className="page-title" style={{ fontSize: '16px', marginBottom: '16px' }}>Sales vs Purchases (Last 7 Days)</h3>
          <div style={{ height: '300px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesData.length > 0 ? salesData : mockSalesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} tickFormatter={(val) => `₹${val}`} />
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <RechartsTooltip formatter={(value) => money(value)} />
                <Area type="monotone" dataKey="sales" name="Sales" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Medicines */}
        <div className="card" style={{ flex: 1 }}>
          <h3 className="page-title" style={{ fontSize: '16px', marginBottom: '16px' }}>Top Selling Medicines</h3>
          <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
             {topMedicines.length > 0 ? (
               <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={topMedicines} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="total_sold" nameKey="medicine_name">
                      {topMedicines.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                    </Pie>
                    <RechartsTooltip formatter={(value, name) => [`${value} units`, name]} />
                  </PieChart>
               </ResponsiveContainer>
             ) : (
               <p className="text-muted">Not enough data yet</p>
             )}
          </div>
        </div>
      </div>

      {/* Tables Row */}
      <div className="flex" style={{ gap: '24px' }}>
        
        {/* Recent Sales */}
        <div className="card" style={{ flex: 1 }}>
          <div className="flex-between">
            <h3 className="page-title" style={{ fontSize: '16px', marginBottom: 0 }}>Recent Sales</h3>
            <button className="btn-secondary btn-sm" onClick={() => navigate("/sales")}>View All</button>
          </div>
          <Table columns={recentSalesColumns} rows={recentSales} empty="No recent sales found." />
        </div>

        {/* Low Stock Alerts */}
        <div className="card" style={{ flex: 1 }}>
          <div className="flex-between">
            <h3 className="page-title" style={{ fontSize: '16px', marginBottom: 0 }}>Low Stock Alerts</h3>
            <button className="btn-secondary btn-sm" onClick={() => navigate("/inventory")}>Manage Stock</button>
          </div>
          <Table columns={lowStockColumns} rows={lowStockItems} empty="All stock levels look healthy." />
        </div>
      </div>
    </div>
  );
}