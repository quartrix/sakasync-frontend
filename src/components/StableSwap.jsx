// Stacks two versions in one grid cell. The hidden one still takes up space,
// so the block never changes height when you switch.
export default function StableSwap({
  showFirst,
  first,
  second,
  className = "",
}) {
  return (
    <div className={`grid ${className}`}>
      <div
        className={`col-start-1 row-start-1 ${showFirst ? "" : "invisible"}`}
      >
        {first}
      </div>
      <div
        className={`col-start-1 row-start-1 ${showFirst ? "invisible" : ""}`}
      >
        {second}
      </div>
    </div>
  );
}
