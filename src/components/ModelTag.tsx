import { modelName, modelOrb } from "./format";

/** Every AI shopper is shown by name with its own small mark. */
export default function ModelTag({ model, short }: { model: string; short?: boolean }) {
  const name = modelName(model);
  return <span className={`tag ${modelOrb(model)}`}><i aria-hidden />{short ? name.split(" ")[0] : name}</span>;
}
