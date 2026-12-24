import { useEffect, useState } from 'react';
import axios from 'axios';
import CategoryFilter from './CategoryFilter.jsx';
import ProductList from './ProductList.jsx';
import CartSummary from './CartSummary.jsx';

export default function App() {
  const initialFail = new URLSearchParams(window.location.search).get('fail') === '1';

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [simulateFail, setSimulateFail] = useState(initialFail);

  const [activeCategory, setActiveCategory] = useState('Semua');
  const [cart, setCart] = useState({});
  const [notice, setNotice] = useState('');

  async function loadProducts(shouldFail = simulateFail) {
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.get('/products', {
        params: shouldFail ? { fail: '1' } : undefined,
      });
      setProducts(data);
    } catch (err) {
      setError(
        err.response?.data?.message || `Gagal memuat katalog koperasi (HTTP ${err.response?.status || 'Error'}).`,
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts(initialFail);
  }, []);

  function handleUpdateQty(product, delta) {
    setNotice('');
    setCart((prev) => {
      const current = prev[product.id] || 0;
      const next = current + delta;

      if (next > product.stock) {
        setNotice(`Jumlah "${product.name}" tidak dapat melebihi stok tersedia (${product.stock} unit).`);
        return prev;
      }

      if (next <= 0) {
        const { [product.id]: _removed, ...rest } = prev;
        return rest;
      }

      return { ...prev, [product.id]: next };
    });
  }

  const categories = ['Semua', ...new Set(products.map((p) => p.category))];
  const visibleProducts =
    activeCategory === 'Semua'
      ? products
      : products.filter((p) => p.category === activeCategory);

  return (
    <>
      <header className="site-header">
        <div className="container">
          <a className="breadcrumb" href="/">← Kembali ke Daftar Modul</a>
          <p className="eyebrow">Modul 08 · COTS 1 · Soal 2</p>
          <h1>Simulasi Belanja Koperasi</h1>
          <p className="subtitle">
            Tambah atau kurangi jumlah barang sesuai stok; isi keranjang tetap terjaga saat kategori berpindah.
          </p>
        </div>
      </header>

      <main className="container shop-layout">
        <section>
          <div className="card" style={{ marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Katalog Barang</h2>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const next = !simulateFail;
                    setSimulateFail(next);
                    loadProducts(next);
                  }}
                >
                  {simulateFail ? 'Pulihkan API' : 'Simulasi API Gagal'}
                </button>
                <a className="btn btn-secondary" style={{ textDecoration: 'none' }} href="./relawan.html">
                  ← Soal 1: Relawan
                </a>
              </div>
            </div>

            {!loading && !error && (
              <CategoryFilter
                categories={categories}
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
              />
            )}
          </div>

          {notice && (
            <div className="alert alert-warn" role="alert" data-testid="shop-notice">
              {notice}
            </div>
          )}

          {loading && <div className="alert alert-info">Memuat katalog barang koperasi...</div>}

          {!loading && error && (
            <div className="alert alert-error" role="alert">
              <p style={{ margin: '0 0 10px' }}>{error}</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setSimulateFail(false);
                  loadProducts(false);
                }}
              >
                Coba Lagi
              </button>
            </div>
          )}

          {!loading && !error && (
            <ProductList
              products={visibleProducts}
              cart={cart}
              onUpdateQty={handleUpdateQty}
            />
          )}
        </section>

        <CartSummary products={products} cart={cart} onUpdateQty={handleUpdateQty} />
      </main>
    </>
  );
}
