// frontend/src/pages/sales/RequirementForm.jsx
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import { customersApi, requirementsApi, productsApi } from '../../api';

const emptyItem = () => ({
  product_id: null,
  product_name: '',
  quantity: 1,
  unit: 'pcs',
  base_price: '',      // string while editing ('' allowed)
  discount_pct: '',    // string while editing ('' allowed)
  discount_amt: 0,
  expected_price: 0,
  remarks: '',
  is_custom: false,    // true when user typed a name not in the catalog
});

function toList(res, key) {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  if (res && Array.isArray(res[key])) return res[key];
  return [];
}

export default function RequirementForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    customer_id: null,
    customer_name: '',
    contact_person: '',
    mobile: '',
    email: '',
    expected_delivery_date: '',
    priority: 'medium',
    status: 'open',
    notes: '',
    items: [emptyItem()],
  });

  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customersError, setCustomersError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeProductRow, setActiveProductRow] = useState(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // 1. Fetch customers and products independently
  useEffect(() => {
    (async () => {
      try {
        const custRes = await customersApi.list();
        setCustomers(toList(custRes, 'customers'));
      } catch (err) {
        console.error('Failed to load customers', err);
        setCustomersError('Could not load customers.');
      }
      try {
        const prodRes = await productsApi.list();
        setProducts(toList(prodRes, 'products'));
      } catch (err) {
        console.error('Failed to load products', err);
      }
    })();
  }, []);

  // 2. Load existing requirement (Edit mode)
  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const data = await requirementsApi.get(id);

        const itemsWithCalc = Array.isArray(data.items) && data.items.length
          ? data.items.map((it) => ({
              ...it,
              base_price:
                it.expected_price != null ? String(it.expected_price) : '',
              discount_pct: '',
              discount_amt: 0,
              expected_price: Number(it.expected_price) || 0,
              // If the saved item has no product_id, it was a custom product
              is_custom: !it.product_id,
            }))
          : [emptyItem()];

        setForm({
          customer_id: data.customer_id || null,
          customer_name: data.customer_name || '',
          contact_person: data.contact_person || '',
          mobile: data.mobile || '',
          email: data.email || '',
          expected_delivery_date: data.expected_delivery_date || '',
          priority: data.priority || 'medium',
          status: data.status || 'open',
          notes: data.notes || '',
          items: itemsWithCalc,
        });
        setSearchTerm(data.customer_name || '');
      } catch (err) {
        console.error(err);
        setError('Failed to load requirement');
      }
    })();
  }, [id, isEdit]);

  // --- CUSTOMER SELECTION LOGIC ---
  const handleCustomerNameChange = (val) => {
    setSearchTerm(val);
    setShowDropdown(true);
    setForm((f) => ({ ...f, customer_id: null, customer_name: val }));
  };

  const handleSelectCustomer = (customer) => {
    setForm((f) => ({
      ...f,
      customer_id: customer.id || null,
      customer_name: customer.name || '',
      contact_person: customer.contact_person || '',
      mobile: customer.mobile || '',
      email: customer.email || '',
    }));
    setSearchTerm(customer.name || '');
    setShowDropdown(false);
  };

  const term = searchTerm.trim().toLowerCase();
  const filteredCustomers =
    !term || form.customer_id
      ? customers
      : customers.filter((c) =>
          [c.name, c.mobile, c.email, c.organization, c.contact_person]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(term))
        );

  // --- PRODUCT & PRICING LOGIC ---
  const setItem = (idx, k, v) => {
    setForm((f) => {
      const items = [...f.items];
      items[idx] = { ...items[idx], [k]: v };
      return { ...f, items };
    });
  };

  const handleSelectProduct = (idx, product) => {
    setForm((f) => {
      const items = [...f.items];
      const current = items[idx] || {};
      const basePriceRaw = product.selling_price ?? product.price ?? '';
      const basePriceStr = basePriceRaw === '' ? '' : String(basePriceRaw);
      const basePriceNum =
        basePriceStr === '' ? 0 : parseFloat(basePriceStr) || 0;

      const discountStr = current.discount_pct ?? '';
      const discountNum =
        discountStr === '' ? 0 : parseFloat(discountStr) || 0;
      const discountAmt = basePriceNum * (discountNum / 100);
      const finalPrice = Math.max(0, basePriceNum - discountAmt);

      items[idx] = {
        ...current,
        product_id: product.id || null,
        product_name: product.name || '',
        unit: product.unit || current.unit || 'pcs',
        base_price: basePriceStr,
        discount_pct: discountStr,
        discount_amt: discountAmt,
        expected_price: finalPrice,
        is_custom: false,
      };
      return { ...f, items };
    });
    setActiveProductRow(null);
  };

  // NEW: explicit "use this typed name as a custom product" handler
  const handleSelectCustomProduct = (idx) => {
    setForm((f) => {
      const items = [...f.items];
      const current = items[idx] || {};
      const basePriceNum = parseFloat(current.base_price) || 0;
      const discountNum = parseFloat(current.discount_pct) || 0;
      const discountAmt = basePriceNum * (discountNum / 100);
      const finalPrice = Math.max(0, basePriceNum - discountAmt);

      items[idx] = {
        ...current,
        product_id: null,
        is_custom: true,
        discount_amt: discountAmt,
        expected_price: finalPrice,
      };
      return { ...f, items };
    });
    setActiveProductRow(null);
  };

  const updatePriceCalc = (idx, basePriceRaw, rawDiscountValue) => {
    const basePriceStr =
      basePriceRaw === '' || basePriceRaw === null || basePriceRaw === undefined
        ? ''
        : String(basePriceRaw);
    const basePriceNum =
      basePriceStr === '' ? 0 : parseFloat(basePriceStr) || 0;

    const discountStr =
      rawDiscountValue === '' ||
      rawDiscountValue === null ||
      rawDiscountValue === undefined
        ? ''
        : String(rawDiscountValue);
    const discountNum =
      discountStr === '' ? 0 : parseFloat(discountStr) || 0;

    const discountAmt = basePriceNum * (discountNum / 100);
    const finalPrice = Math.max(0, basePriceNum - discountAmt);

    setForm((f) => {
      const items = [...f.items];
      items[idx] = {
        ...items[idx],
        base_price: basePriceStr,
        discount_pct: discountStr,
        discount_amt: discountAmt,
        expected_price: finalPrice,
      };
      return { ...f, items };
    });
  };

  const addItem = () =>
    setForm((f) => ({ ...f, items: [...f.items, emptyItem()] }));
  const removeItem = (idx) =>
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  // Totals
  const totalGross = form.items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.base_price) || 0),
    0
  );
  const totalDiscount = form.items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.discount_amt) || 0),
    0
  );
  const totalNet = form.items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.expected_price) || 0),
    0
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const cleanedItems = form.items
        .filter((it) => (it.product_name || '').trim() || it.product_id)
        .map((it) => ({
          product_id: it.product_id, // null for custom products
          product_name: (it.product_name || '').trim(),
          quantity: Number(it.quantity) || 0,
          unit: it.unit,
          expected_price: Number(it.expected_price) || 0,
          remarks: it.remarks,
        }));

      const payload = {
        ...form,
        expected_delivery_date: form.expected_delivery_date || null,
        items: cleanedItems,
      };

      if (isEdit) await requirementsApi.update(id, payload);
      else await requirementsApi.create(payload);
      navigate('/sales/requirements');
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.error ||
          err?.response?.data?.message ||
          'Failed to save requirement'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title={isEdit ? 'Edit Requirement' : 'New Requirement'} />
      {error && <div className="alert alert-danger">{error}</div>}

      <form
        onSubmit={handleSubmit}
        className="form-grid"
        style={{ position: 'relative' }}
      >
        {/* CUSTOMER SEARCH + DROPDOWN */}
        <label className="full" style={{ position: 'relative' }}>
          Customer ({customers.length})
          <input
            value={searchTerm}
            onChange={(e) => handleCustomerNameChange(e.target.value)}
            onFocus={() => setShowDropdown(true)}
            onClick={() => setShowDropdown(true)}
            onBlur={() => setTimeout(() => setShowDropdown(false), 250)}
            placeholder="Click to choose a customer or type to search…"
            autoComplete="off"
          />

          {customersError && (
            <small
              style={{ color: '#dc2626', display: 'block', marginTop: '4px' }}
            >
              {customersError}
            </small>
          )}

          {form.customer_id && (
            <small
              style={{ color: '#16a34a', display: 'block', marginTop: '4px' }}
            >
              ✓ Linked to customer #{form.customer_id}
              {form.mobile ? ` · ${form.mobile}` : ''}
              {form.email ? ` · ${form.email}` : ''}
            </small>
          )}

          {showDropdown && (
            <ul
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: 'white',
                border: '1px solid #ccc',
                borderRadius: '4px',
                maxHeight: '240px',
                overflowY: 'auto',
                zIndex: 20,
                padding: 0,
                margin: 0,
                listStyle: 'none',
                boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
              }}
            >
              {filteredCustomers.length === 0 ? (
                <li style={{ padding: '10px', color: '#888' }}>
                  {customers.length === 0
                    ? 'No customers found. Add customers on the Customers page.'
                    : 'No matching customers'}
                </li>
              ) : (
                filteredCustomers.map((c) => (
                  <li
                    key={c.id}
                    onMouseDown={() => handleSelectCustomer(c)}
                    style={{
                      padding: '10px',
                      cursor: 'pointer',
                      borderBottom: '1px solid #eee',
                      backgroundColor: 'white',
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.backgroundColor = '#f0f0f0')
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.backgroundColor = 'white')
                    }
                  >
                    <strong>{c.name}</strong>
                    {c.organization && (
                      <span
                        style={{
                          color: '#666',
                          fontSize: '0.85em',
                          marginLeft: '8px',
                        }}
                      >
                        {c.organization}
                      </span>
                    )}
                    {c.mobile && (
                      <span
                        style={{
                          color: '#666',
                          fontSize: '0.85em',
                          marginLeft: '8px',
                        }}
                      >
                        {c.mobile}
                      </span>
                    )}
                    {c.email && (
                      <span
                        style={{
                          color: '#888',
                          fontSize: '0.8em',
                          marginLeft: '8px',
                        }}
                      >
                        {c.email}
                      </span>
                    )}
                  </li>
                ))
              )}
            </ul>
          )}
        </label>

        {/* PRODUCTS TABLE */}
        <div className="full">
          <h3>Requested Items</h3>
          <p style={{ margin: '0 0 10px 0', fontSize: '13px', color: '#6b7280' }}>
            Pick a product from the catalog, or type a new name and choose
            <strong> "Add as new product"</strong> to save it as a custom item
            without adding it to the catalog.
          </p>

          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '25%' }}>Product (Search)</th>
                <th>Qty</th>
                <th>Unit</th>
                <th>Base Price</th>
                <th>Disc (%)</th>
                <th>Disc Amt</th>
                <th>Final Price</th>
                <th>Remarks</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {form.items.map((it, idx) => {
                const prodSearch = (it.product_name || '')
                  .toLowerCase()
                  .trim();
                const filteredProducts = products.filter(
                  (p) =>
                    (p.name || '').toLowerCase().includes(prodSearch) ||
                    (p.code || '').toLowerCase().includes(prodSearch)
                );
                const exactMatch = filteredProducts.some(
                  (p) => (p.name || '').toLowerCase() === prodSearch
                );
                // Offer "add as new" when the user has typed something, it
                // doesn't exactly match a catalog product, and the row
                // isn't already linked to a catalog product.
                const canAddAsNew =
                  prodSearch.length > 0 && !exactMatch && !it.product_id;

                return (
                  <tr key={idx}>
                    <td style={{ position: 'relative' }}>
                      <input
                        value={it.product_name || ''}
                        onChange={(e) => {
                          setItem(idx, 'product_name', e.target.value);
                          setItem(idx, 'product_id', null);
                          setItem(idx, 'is_custom', true);
                          setActiveProductRow(idx);
                        }}
                        onFocus={() => setActiveProductRow(idx)}
                        onBlur={() =>
                          setTimeout(() => setActiveProductRow(null), 250)
                        }
                        placeholder="Search catalog or type a new product…"
                        autoComplete="off"
                        style={{ paddingRight: '44px' }}
                      />
                      {it.is_custom && it.product_name && (
                        <span
                          style={{
                            position: 'absolute',
                            top: '50%',
                            right: '8px',
                            transform: 'translateY(-50%)',
                            background: '#fef3c7',
                            color: '#92400e',
                            padding: '2px 6px',
                            borderRadius: '3px',
                            fontSize: '10px',
                            fontWeight: 'bold',
                            pointerEvents: 'none',
                          }}
                          title="Custom product — not linked to catalog"
                        >
                          NEW
                        </span>
                      )}

                      {activeProductRow === idx && prodSearch.length > 0 && (
                        <ul
                          style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            background: 'white',
                            border: '1px solid #ccc',
                            borderRadius: '4px',
                            maxHeight: '260px',
                            overflowY: 'auto',
                            zIndex: 10,
                            padding: 0,
                            margin: 0,
                            listStyle: 'none',
                            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                          }}
                        >
                          {filteredProducts.map((p) => (
                            <li
                              key={p.id}
                              onMouseDown={() => handleSelectProduct(idx, p)}
                              style={{
                                padding: '8px',
                                cursor: 'pointer',
                                borderBottom: '1px solid #eee',
                                backgroundColor: 'white',
                              }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.backgroundColor =
                                  '#f0f0f0')
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.backgroundColor =
                                  'white')
                              }
                            >
                              <strong>{p.name}</strong>{' '}
                              <span
                                style={{ color: '#888', fontSize: '12px' }}
                              >
                                ({p.code})
                              </span>
                              <span
                                style={{
                                  float: 'right',
                                  color: '#16a34a',
                                }}
                              >
                                ₹{p.selling_price || 0}
                              </span>
                            </li>
                          ))}

                          {canAddAsNew && (
                            <li
                              onMouseDown={() =>
                                handleSelectCustomProduct(idx)
                              }
                              style={{
                                padding: '10px',
                                cursor: 'pointer',
                                borderTop: filteredProducts.length
                                  ? '1px dashed #ccc'
                                  : 'none',
                                backgroundColor: '#f0fdf4',
                                color: '#166534',
                              }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.backgroundColor =
                                  '#dcfce7')
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.backgroundColor =
                                  '#f0fdf4')
                              }
                            >
                              <div>
                                <strong>
                                  ＋ Add "{it.product_name}" as new product
                                </strong>
                              </div>
                              <div
                                style={{
                                  fontSize: '11px',
                                  color: '#4b5563',
                                  marginTop: '2px',
                                }}
                              >
                                Not in catalog — will be saved as a custom
                                product using the name you typed
                              </div>
                            </li>
                          )}
                        </ul>
                      )}
                    </td>

                    <td>
                      <input
                        type="number"
                        min="1"
                        value={it.quantity}
                        onChange={(e) =>
                          setItem(idx, 'quantity', e.target.value)
                        }
                        style={{ width: '60px' }}
                      />
                    </td>

                    <td>
                      <input
                        value={it.unit || ''}
                        onChange={(e) => setItem(idx, 'unit', e.target.value)}
                        style={{ width: '60px' }}
                      />
                    </td>

                    <td>
                      <input
                        type="number"
                        step="0.01"
                        value={it.base_price}
                        onChange={(e) =>
                          updatePriceCalc(
                            idx,
                            e.target.value,
                            it.discount_pct
                          )
                        }
                        style={{ width: '90px' }}
                      />
                    </td>

                    <td>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={it.discount_pct}
                        onChange={(e) =>
                          updatePriceCalc(
                            idx,
                            it.base_price,
                            e.target.value
                          )
                        }
                        style={{ width: '60px' }}
                      />
                    </td>

                    <td>
                      <input
                        type="text"
                        value={`₹${Number(it.discount_amt || 0).toFixed(2)}`}
                        readOnly
                        style={{
                          width: '80px',
                          backgroundColor: '#f9f9f9',
                          color: '#d97706',
                        }}
                      />
                    </td>

                    <td>
                      <input
                        type="text"
                        value={`₹${Number(it.expected_price || 0).toFixed(2)}`}
                        readOnly
                        style={{
                          width: '90px',
                          backgroundColor: '#f9f9f9',
                          color: '#16a34a',
                          fontWeight: 'bold',
                        }}
                      />
                    </td>

                    <td>
                      <input
                        value={it.remarks || ''}
                        onChange={(e) =>
                          setItem(idx, 'remarks', e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <button
                        type="button"
                        className="btn-link btn-link-danger"
                        onClick={() => removeItem(idx)}
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <button
            type="button"
            className="btn-secondary"
            onClick={addItem}
            style={{ marginTop: '10px' }}
          >
            + Add Item
          </button>

          {/* TOTAL SUMMARY BOX */}
          <div
            style={{
              marginTop: '20px',
              display: 'flex',
              justifyContent: 'flex-end',
            }}
          >
            <div
              style={{
                background: '#f8f9fa',
                padding: '15px 25px',
                borderRadius: '8px',
                border: '1px solid #ddd',
                minWidth: '300px',
              }}
            >
              <h4
                style={{
                  margin: '0 0 10px 0',
                  color: '#333',
                  borderBottom: '1px solid #ccc',
                  paddingBottom: '5px',
                }}
              >
                Summary
              </h4>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '5px',
                  fontSize: '14px',
                }}
              >
                <span>Total Gross Amount:</span>
                <span>₹{totalGross.toFixed(2)}</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '5px',
                  fontSize: '14px',
                  color: '#d97706',
                }}
              >
                <span>Total Discount:</span>
                <span>- ₹{totalDiscount.toFixed(2)}</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '10px',
                  paddingTop: '10px',
                  borderTop: '1px dashed #ccc',
                  fontSize: '18px',
                  color: '#16a34a',
                  fontWeight: 'bold',
                }}
              >
                <span>Net Amount:</span>
                <span>₹{totalNet.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate('/sales/requirements')}
            disabled={saving}
          >
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Requirement'}
          </button>
        </div>
      </form>
    </>
  );
}