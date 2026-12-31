import type { ReactNode } from 'react'
import { useWords, type Words } from './words'
import './table.css'

/**
 * Rows and columns. The first cell of a row names the row. Wide tables scroll sideways inside their
 * own frame, and `empty` is said when there is nothing to list.
 */
export function Table({ caption, columns, rows, empty }: { caption: Words; columns: readonly Words[]; rows: ReadonlyArray<{ key: string; cells: readonly ReactNode[] }>; empty?: Words }): React.ReactElement {
  const words = useWords()
  return (
    <div className="k-table" role="region" tabIndex={0} aria-label={words(caption)}>
      <table>
        <caption>{words(caption)}</caption>
        <thead>
          <tr>
            {columns.map((column, i) => (
              <th key={i} scope="col">
                {words(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty !== undefined && (
            <tr>
              <td colSpan={columns.length}>{words(empty)}</td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={i}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
