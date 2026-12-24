export default function CategoryFilter({ categories, activeCategory, onSelectCategory }) {
  return (
    <div className="pill-bar" role="tablist" aria-label="Filter Kategori Barang">
      {categories.map((cat) => (
        <button
          key={cat}
          type="button"
          className={`pill ${activeCategory === cat ? 'active' : ''}`}
          onClick={() => onSelectCategory(cat)}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}
