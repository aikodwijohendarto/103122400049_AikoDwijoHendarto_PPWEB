function formatRp(n) {
  return 'Rp' + n.toLocaleString('id-ID');
}

export default function ProductList({ products, cart, onUpdateQty }) {
  if (products.length === 0) {
    return <div className="alert alert-warn">Tidak ada barang pada kategori ini.</div>;
  }

  return (
    <div className="product-grid">
      {products.map((product) => {
        const qty = cart[product.id] || 0;
        const atLimit = qty >= product.stock;

        return (
          <article key={product.id} className="card product-card" data-testid={`product-${product.id}`}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '8px', marginBottom: '6px' }}>
                <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{product.name}</h3>
                <span className="badge">{product.category}</span>
              </div>
              <p style={{ margin: '0 0 4px', fontWeight: 700, color: 'var(--primary)' }}>
                {formatRp(product.price)}
              </p>
              <p className="muted-note" style={{ margin: 0 }}>
                Stok tersedia: <strong>{product.stock}</strong> unit
                {atLimit ? ' (batas stok tercapai)' : ''}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div className="qty-control">
                <button
                  type="button"
                  className="btn-secondary"
                  aria-label={`Kurangi ${product.name}`}
                  disabled={qty <= 0}
                  onClick={() => onUpdateQty(product, -1)}
                >
                  −
                </button>
                <span className="qty-value" data-testid={`qty-${product.id}`}>
                  {qty}
                </span>
                <button
                  type="button"
                  className="btn-primary"
                  aria-label={`Tambah ${product.name}`}
                  onClick={() => onUpdateQty(product, 1)}
                >
                  +
                </button>
              </div>
              {qty > 0 && (
                <span className="muted-note" style={{ fontWeight: 600 }}>
                  {formatRp(qty * product.price)}
                </span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
