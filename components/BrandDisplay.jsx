import styles from "./BrandDisplay.module.css";

const panels = { "the-ciso-factory": 3, heilbronn: 2 };

function PropsForBrand({ brand }) {
  const cover = <img src={`/works/${brand.slug}.jpg`} loading="lazy" alt="" draggable={false} />;
  switch (brand.slug) {
    case "mexican-choice":
      return <><div className={styles.checks} /><div className={styles.cartonEnd}>{cover}</div></>;
    case "the-ciso-factory":
      return <div className={styles.lightPool} />;
    case "container-kart":
      return <div className={styles.stock}><i /><i /><i /></div>;
    case "mumzart":
      return <><div className={styles.parcel}>{cover}</div><div className={styles.tape}>mumzart　 ·　 mumzart　 ·　 mumzart　 ·　 mumzart</div></>;
    case "mbns":
      return <div className={styles.watch}><div className={styles.dial}><i /></div></div>;
    case "al-anees":
      return <div className={styles.bracket}><i /><i /></div>;
    case "heilbronn":
      return <div className={styles.bookmark} />;
  }
}

export default function BrandDisplay({ brand, index, warm, running, onReady }) {
  const [file, caption] = brand.shots[index];
  const count = panels[brand.slug] ?? 1;
  const next = brand.shots[index + 1];
  return (
    <div className={styles.set} data-project={brand.slug} data-running={running}>
      <div className={styles.props} aria-hidden="true"><PropsForBrand brand={brand} /></div>
      <div className={styles.object}>
        <div key={file} className={styles.surface} style={{ "--panels": count }}>
          {Array.from({ length: count }, (_, panel) => (
            <div key={panel} className={styles.panel} style={{ "--panel": panel }}>
              <img src={`/works/${brand.slug}/${file}.webp`} alt={panel ? "" : brand.name + " — " + caption}
                loading={warm ? "eager" : "lazy"} decoding="async" draggable={false}
                onLoad={panel === 0 ? () => onReady(index) : undefined} />
            </div>
          ))}
        </div>
      </div>
      {warm && next && <img className={styles.preload} src={`/works/${brand.slug}/${next[0]}.webp`} alt="" />}
    </div>
  );
}
