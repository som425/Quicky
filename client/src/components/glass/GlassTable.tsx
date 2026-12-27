import React from 'react';

export const GlassTable = ({
  className = '',
  children,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) => (
  <div className="glass-table-wrap">
    <table
      className={`w-full text-left text-[13.5px] text-[var(--glass-text-secondary)] ${className}`}
      {...props}
    >
      {children}
    </table>
  </div>
);

export const GlassTableHeader = ({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <thead
    className={`border-b border-[var(--glass-border)] text-[11px] uppercase font-semibold tracking-wider text-[var(--glass-text-muted)] ${className}`}
    {...props}
  >
    {children}
  </thead>
);

export const GlassTableBody = ({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <tbody className={`divide-y divide-[var(--glass-border)] ${className}`} {...props}>
    {children}
  </tbody>
);

export const GlassTableRow = ({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={`transition-colors ${className}`} {...props}>
    {children}
  </tr>
);

export const GlassTableHead = ({
  className = '',
  children,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th
    className={`px-4 py-3 font-semibold text-[var(--glass-text-muted)] whitespace-nowrap ${className}`}
    {...props}
  >
    {children}
  </th>
);

export const GlassTableCell = ({
  className = '',
  children,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={`px-4 py-3.5 align-middle ${className}`} {...props}>
    {children}
  </td>
);
