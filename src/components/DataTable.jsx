// Display-only table. Pages pass the columns and the rows from the backend.
// columns: [{ key, header, render?: (row) => node, className? }]
export default function DataTable({
  columns,
  rows = [],
  rowKey = (row) => row.id,
  emptyMessage = "Nothing to show.",
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left">
        <thead>
          <tr className="bg-[#f4f4f2]">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-6 py-3 text-xs font-medium text-neutral-600 ${column.className || ""}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {rows.map((row, index) => (
            <tr key={rowKey(row) ?? index}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`px-6 py-4 text-xs text-neutral-800 ${column.className || ""}`}
                >
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={columns.length}
                className="px-6 py-10 text-center text-xs text-neutral-500"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
