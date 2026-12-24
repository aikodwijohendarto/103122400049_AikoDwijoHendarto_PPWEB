function formatRp(n) {
  return 'Rp' + n.toLocaleString('id-ID');
}

export default function CartSummary({ products, cart, onUpdateQty }) {
  const cartItems = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const product = products.find((p) => p.id === id);
      return product ? { product, qty, subtotal: product.price * qty } : null;
    })
    .filter(Boolean);

  const totalItems = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const grandTotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);

  return (
    <aside className="card cart-panel" aria-label="Keranjang Belanja" data-testid="cart-summary">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <h2 style={{ margin: 0, fontSize: '1.12rem' }}>Keranjang Belanja</h2>
        <span className="badge badge-ok">{totalItems} item</span>
      </div>

      {cartItems.length === 0 ? (
        <p className="muted-note" style={{ margin: 0 }}>
          Keranjang masih kosong. Tambahkan barang dari katalog untuk melihat subtotal dan total belanja.
        </p>
      ) : (
        <>
          {cartItems.map(({ product, qty, subtotal }) => (
            <div key={product.id} className="cart-item" data-testid={`cart-item-${product.id}`}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{product.name}</div>
                <div className="muted-note" style={{ fontSize: '0.82rem' }}>
                  {product.category} · {qty} × {formatRp(product.price)}
                </div>
                <div className="qty-control" style={{ marginTop: '6px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '2px 8px', minWidth: '28px' }}
                    onClick={() => onUpdateQty(product, -1)}
                  >
                    −
                  </button>
                  <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>{qty}</span>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '2px 8px', minWidth: '28px' }}
                    onClick={() => onUpdateQty(product, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              <strong style={{ whiteSpace: 'nowrap', fontSize: '0.92rem' }}>{formatRp(subtotal)}</strong>
            </div>
          ))}

          <div className="cart-total">
            <span>Total Belanja</span>
            <strong data-testid="grand-total" style={{ color: 'var(--primary)' }}>
              {formatRp(grandTotal)}
            </strong>
          </div>
        </>
      )}
    </aside>
  );
}
