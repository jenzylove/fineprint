"use client";
import { bigImage } from "./format";
import { useProduct } from "./Shelf";

const NOTES = [
  { n: "1", t: "A real shelf", d: "Real moisturisers from Open Beauty Facts, each with its real ingredient list." },
  { n: "2", t: "An errand", d: "Each AI shopper is told what the person needs, like fragrance free for eczema." },
  { n: "3", t: "Flagsmith picks the version", d: "Version A is the plain shelf. Version B changes one thing. Flagsmith decides per shopper." },
  { n: "4", t: "Verdict, then ship", d: "Every buy is scored against the real ingredients. Flagsmith says if B changed the pick." },
];

/** How it works, drawn as an annotated product: the photo in the middle, four notes on hairlines. */
export default function Anatomy({ productId }: { productId: string }) {
  const { product } = useProduct(productId);
  const img = bigImage(product?.imageUrl);
  const note = (x: (typeof NOTES)[number]) => (
    <div key={x.n} className="note">
      <div className="n">{x.n}</div>
      <h3>{x.t}</h3>
      <p>{x.d}</p>
    </div>
  );
  return (
    <div className="anatomy">
      <div className="col l">{NOTES.slice(0, 2).map(note)}</div>
      <div className="bottle">{img ? <img src={img} alt={product ? `${product.brand} ${product.name}` : ""} /> : null}</div>
      <div className="col r">{NOTES.slice(2).map(note)}</div>
    </div>
  );
}
