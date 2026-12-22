import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Printer, SlidersHorizontal, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import FilterDrawer from '../components/common/FilterDrawer'
import PageHeader from '../components/common/PageHeader'
import PanelLoader from '../components/common/PanelLoader'
import Select from '../components/common/Select'
import useToast from '../components/common/useToast'
import { apiRequest } from '../utils/api'
import '../components/fees/fee-vouchers.css'

const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-PK', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
}

function formatMonth(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-PK', { month: 'long', year: 'numeric' }).format(new Date(`${value}-01T00:00:00`))
}

function amountFor(student, overrides, key, fallback = 0) {
  const raw = overrides?.[student.id]?.[key]
  return Number(raw === undefined || raw === '' ? fallback : raw) || 0
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatAmount(amount) {
  const value = Number(amount || 0)
  return value > 0 ? value.toLocaleString('en-PK') : '-'
}

function getSectionFromClassName(className) {
  const match = String(className || '').trim().match(/(?:^|[\s/-])([A-Za-z])$/)
  return match ? match[1].toUpperCase() : ''
}

function renderVoucherCopy(student, month, issueDate, dueDate, amounts, voucherNumbers, copyLabel, dotClass, hasCutGuide) {
  const previous = amountFor(student, amounts, 'previousBalance', student.previousBalance)
  const admission = amountFor(student, amounts, 'admissionFee')
  const monthly = amountFor(student, amounts, 'monthlyFee', student.monthlyFee)
  const late = amountFor(student, amounts, 'lateFee', 100)
  const received = amountFor(student, amounts, 'receivedAmount', student.currentPaidAmount)
  const total = previous + admission + monthly
  const afterDue = total + late
  const balance = afterDue - received
  const fields = [
    ['Roll No:', student.rollNo],
    ['Date of Issue:', formatDate(issueDate)],
    ['Date Submitted:', ''],
    ['Student Name:', student.name],
    ['Father Name:', student.parentName],
    ['Class:', student.className],
    ['Group:', student.group],
  ]
  const feeRows = [
    ['Previous Balance', previous, false],
    ['Admission Fee', admission, false],
    ['Monthly Fee', monthly, false],
    ['TOTAL', total, true],
    ['Late Fee', late, false],
    ['After Due Date You Will Pay', afterDue, false],
    ['Receive Amount', received, false],
    ['TOTAL BALANCE', balance, true],
  ]

  return `
    <section class="voucher-col">
      ${hasCutGuide ? '<span class="cut-guide-label cut-top">CUT ON GUIDE</span><span class="cut-guide-label cut-bottom">CUT ON GUIDE</span>' : ''}
      <div class="voucher-main">
        <header class="voucher-header">
          <div class="brand-row">
            <div class="crest-box">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21V7" />
                <path d="m16 12 2 2 4-4" />
                <path d="M22 6V4a1 1 0 0 0-1-1h-5a4 4 0 0 0-4 4 4 4 0 0 0-4-4H3a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h6a3 3 0 0 1 3 3 3 3 0 0 1 3-3h6a1 1 0 0 0 1-1v-1.3" />
              </svg>
            </div>
            <div class="brand-copy">
              <h1>IQBAL Coaching Centre</h1>
              <p>Plot # 99/21 Sec 5-D New Karachi.</p>
              <p>0334-3458645, 03310-2013871</p>
            </div>
          </div>
          <div class="voucher-meta-row">
            <span class="copy-badge"><i class="copy-dot ${dotClass}"></i>${copyLabel}</span>
            <div class="period-meta">
              <span class="period-month">${escapeHtml(formatMonth(month))}</span>
              <span class="period-due">Due: ${escapeHtml(formatDate(dueDate))}</span>
            </div>
          </div>
        </header>

        <div class="serial-row"><span>Serial No:</span><strong>${escapeHtml(voucherNumbers[student.id] || '')}</strong></div>

        <div class="student-box">
          ${fields.map(([label, value]) => `<div class="info-line"><span class="info-label">${label}</span><span class="info-fill">${escapeHtml(value || '')}</span></div>`).join('')}
        </div>

        <div class="fee-table-wrap">
          <table class="fee-table">
            <thead>
              <tr><th colspan="2" class="main-th">STUDENT FEE</th></tr>
              <tr><th class="sub-th description-col">DESCRIPTION</th><th class="sub-th amount-col">AMOUNT</th></tr>
            </thead>
            <tbody>
              ${feeRows.map(([description, amount, bold]) => `<tr class="${bold ? 'row-bold' : ''}"><td>${description}</td><td class="amount-col">${formatAmount(amount)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <footer class="sig-footer"><div class="sig-block">Principal Sign</div><div class="sig-block">Received Sign</div></footer>
    </section>
  `
}

function buildVoucherPrintDocument(students, month, issueDate, dueDate, amounts, voucherNumbers) {
  const copies = [
    ['OFFICE COPY', 'dot-office', true],
    ['RECEIVER COPY', 'dot-receiver', true],
    ['STUDENT COPY', 'dot-student', false],
  ]
  const sheets = students.map((student) => `
    <main class="a4-sheet">
      ${copies.map(([label, dotClass, hasCutGuide]) => renderVoucherCopy(student, month, issueDate, dueDate, amounts, voucherNumbers, label, dotClass, hasCutGuide)).join('')}
    </main>
  `).join('')

  return `<!doctype html>
    <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fee Vouchers - ${escapeHtml(month)}</title>
    <style>
      * { box-sizing: border-box; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
      body { margin: 0; padding: 14px 0 30px; background: #e5e7eb; color: #111827; }
      .print-toolbar { position: fixed; z-index: 5; top: 12px; right: 16px; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 12px; background: #fff; box-shadow: 0 6px 22px #0002; color: #374151; font-size: 12px; }
      .print-toolbar button { padding: 9px 14px; border: 1px solid #111827; border-radius: 8px; background: #111827; color: #fff; font: inherit; font-weight: 650; cursor: pointer; }
      .a4-sheet { width: 297mm; height: 210mm; margin: 14px auto; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); overflow: hidden; background: #fff; box-shadow: 0 8px 24px #0002; }
      .voucher-col { position: relative; min-width: 0; height: 210mm; display: flex; flex-direction: column; justify-content: space-between; padding: 5mm 5.5mm 4mm; background: #fff; }
      .voucher-col:not(:last-child) { border-right: 1px dashed #6b7280; }
      .voucher-main { min-width: 0; }

      /* Improved Clean Header */
      .voucher-header { margin-bottom: 2.8mm; padding: 3mm 3.2mm; border: 1.2px solid #1f2937; border-radius: 2.2mm; background: #f9fafb; }
      .brand-row { display: flex; align-items: center; gap: 3mm; padding-bottom: 2.4mm; border-bottom: 1px solid #d1d5db; }
      .crest-box { width: 11.5mm; height: 11.5mm; flex: 0 0 11.5mm; display: grid; place-items: center; border-radius: 2mm; background: #1f2937; }
      .crest-box svg { width: 6.8mm; height: 6.8mm; fill: none; stroke: #ffffff; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .brand-copy { min-width: 0; }
      .brand-copy h1 { margin: 0 0 0.7mm; color: #111827; font-size: 16px; font-weight: 800; line-height: 1.15; letter-spacing: -0.2px; white-space: nowrap; }
      .brand-copy p { margin: 0.4mm 0 0; color: #374151; font-size: 10px; font-weight: 500; line-height: 1.2; white-space: nowrap; }
      .voucher-meta-row { display: flex; align-items: center; justify-content: space-between; gap: 2mm; padding-top: 2.2mm; }
      .copy-badge { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 1.5mm; padding: 1mm 2.4mm; border: 1px solid #374151; border-radius: 999px; background: #fff; color: #111827; font-size: 9.5px; font-weight: 750; letter-spacing: 0.03em; white-space: nowrap; }
      .copy-dot { width: 2mm; height: 2mm; flex: 0 0 2mm; border-radius: 50%; }
      .dot-office { background: #111827; }
      .dot-receiver { background: #6b7280; }
      .dot-student { border: 1.2px solid #111827; background: #fff; }
      .period-meta { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.2; text-align: right; }
      .period-month { color: #111827; font-size: 10.5px; font-weight: 750; }
      .period-due { color: #4b5563; font-size: 9px; font-weight: 600; }

      .serial-row { min-height: 8.5mm; display: flex; align-items: center; justify-content: space-between; margin-bottom: 2.5mm; padding: 0 1mm; border-bottom: 1.2px solid #1f2937; color: #374151; font-size: 13px; font-weight: 600; }
      .serial-row strong { color: #111827; font-size: 15.5px; font-weight: 800; letter-spacing: 0.04em; }
      .student-box { margin-bottom: 3mm; padding: 2.2mm 3mm; border: 1px solid #374151; border-radius: 2.2mm; background: #fff; }
      .info-line { min-height: 6.8mm; display: grid; grid-template-columns: 27mm minmax(0, 1fr); align-items: center; column-gap: 1.2mm; margin-bottom: 0.6mm; color: #111827; font-size: 11.5px; line-height: 1.1; }
      .info-line:last-child { margin-bottom: 0; }
      .info-label { font-weight: 600; white-space: nowrap; }
      .info-fill { min-width: 0; min-height: 5.4mm; display: flex; align-items: center; overflow: hidden; border-bottom: 1px dashed #4b5563; padding: 0 1mm 0.6mm; font-size: 11.5px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
      .fee-table-wrap { margin-bottom: auto; overflow: hidden; border: 1.2px solid #1f2937; border-radius: 2mm; }
      .fee-table { width: 100%; border-collapse: collapse; color: #111827; font-size: 12px; }
      .fee-table th.main-th { padding: 1.7mm 2.6mm; background: #1f2937; color: #fff; font-size: 13px; font-weight: 750; letter-spacing: 0.04em; text-align: left; }
      .fee-table th.sub-th { padding: 1.4mm 2.6mm; border-bottom: 1px solid #374151; background: #e5e7eb; color: #111827; font-size: 10.5px; font-weight: 750; letter-spacing: 0.02em; text-align: left; }
      .fee-table td { padding: 1.8mm 2.6mm; border-bottom: 1px solid #9ca3af; color: #111827; font-weight: 500; line-height: 1.2; }
      .fee-table tr:last-child td { border-bottom: 0; }
      .fee-table .amount-col { width: 34%; border-left: 1px solid #374151; text-align: left; white-space: nowrap; }
      .fee-table .row-bold td { background: #f3f4f6; font-weight: 750; }
      .sig-footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 5mm; padding-top: 5mm; margin-top: 2mm; }
      .sig-block { width: 42%; padding-top: 1.2mm; border-top: 1px solid #1f2937; color: #111827; font-size: 11px; font-weight: 600; text-align: center; }
      .cut-guide-label { position: absolute; right: -2.1mm; z-index: 2; padding: 1.5mm 0.5mm; background: #fff; color: #4b5563; font-size: 8.5px; font-weight: 600; letter-spacing: 0.03em; writing-mode: vertical-rl; transform: rotate(180deg); }
      .cut-top { top: 5mm; } .cut-bottom { bottom: 5mm; }
      @page { size: A4 landscape; margin: 0; }
      @media print { html, body { width: 297mm; height: auto; margin: 0 !important; padding: 0 !important; background: #fff; } .print-toolbar { display: none; } .a4-sheet { width: 297mm; height: 210mm; margin: 0; box-shadow: none; page-break-after: always; break-after: page; } .a4-sheet:last-child { page-break-after: auto; break-after: auto; } }
      @media screen and (max-width: 1100px) { .a4-sheet { transform: scale(.75); transform-origin: top center; margin-bottom: -45mm; } }
    </style></head><body>
      <div class="print-toolbar"><span>A4 landscape - grayscale ready</span><button onclick="window.print()">Print vouchers</button></div>
      ${sheets}
    </body></html>`
}

function FeeVouchersPage({ auth }) {
  const toast = useToast()
  const [students, setStudents] = useState([])
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [amounts, setAmounts] = useState({})
  const [search, setSearch] = useState('')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [issueDate, setIssueDate] = useState(today())
  const [dueDate, setDueDate] = useState(today())
  const [classFilter, setClassFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [includePaid, setIncludePaid] = useState(false)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [searchDraft, setSearchDraft] = useState('')
  const [classDraft, setClassDraft] = useState('all')
  const [sectionDraft, setSectionDraft] = useState('all')
  const [groupDraft, setGroupDraft] = useState('all')
  const [includePaidDraft, setIncludePaidDraft] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isPrinting, setIsPrinting] = useState(false)

  const loadStudents = useCallback(async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({ month })
      const result = await apiRequest(`/fees/vouchers?${params}`, { token: auth.token })
      const nextStudents = result.data || []
      const nextIds = new Set(nextStudents.map((student) => student.id))
      setStudents(nextStudents)
      setSelectedIds((current) => new Set([...current].filter((id) => nextIds.has(id))))
    } catch (error) {
      toast.error(error.message)
    } finally {
      setIsLoading(false)
    }
  }, [auth.token, month, toast])

  useEffect(() => { loadStudents() }, [loadStudents])

  const eligibleStudents = useMemo(() => students.filter((student) => includePaid || !student.isCurrentMonthPaid), [includePaid, students])

  const filterStudents = useMemo(() => students.filter((student) => includePaidDraft || !student.isCurrentMonthPaid), [includePaidDraft, students])

  const classOptions = useMemo(() => [...new Set(filterStudents.map((student) => student.className).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [filterStudents])

  const sectionOptions = useMemo(() => [...new Set(filterStudents
    .filter((student) => classDraft === 'all' || student.className === classDraft)
    .map((student) => getSectionFromClassName(student.className))
    .filter(Boolean))].sort(), [classDraft, filterStudents])

  const groupOptions = useMemo(() => [...new Set(filterStudents
    .filter((student) => classDraft === 'all' || student.className === classDraft)
    .filter((student) => sectionDraft === 'all' || getSectionFromClassName(student.className) === sectionDraft)
    .map((student) => student.group)
    .filter(Boolean))].sort((a, b) => a.localeCompare(b)), [classDraft, filterStudents, sectionDraft])

  const visibleStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return eligibleStudents
      .filter((student) => classFilter === 'all' || student.className === classFilter)
      .filter((student) => sectionFilter === 'all' || getSectionFromClassName(student.className) === sectionFilter)
      .filter((student) => groupFilter === 'all' || student.group === groupFilter)
      .filter((student) => !query || [student.name, student.parentName, student.rollNo, student.studentId, student.className, student.group]
        .some((value) => String(value || '').toLowerCase().includes(query)))
  }, [classFilter, eligibleStudents, groupFilter, search, sectionFilter])

  const selectedStudents = useMemo(() => eligibleStudents.filter((student) => selectedIds.has(student.id)), [eligibleStudents, selectedIds])
  const filterCount = [
    Boolean(search),
    classFilter !== 'all',
    sectionFilter !== 'all',
    groupFilter !== 'all',
    includePaid,
  ].filter(Boolean).length

  function openFilters() {
    setSearchDraft(search)
    setClassDraft(classFilter)
    setSectionDraft(sectionFilter)
    setGroupDraft(groupFilter)
    setIncludePaidDraft(includePaid)
    setIsFilterOpen(true)
  }

  function applyFilters() {
    setSearch(searchDraft.trim())
    setClassFilter(classDraft)
    setSectionFilter(sectionDraft)
    setGroupFilter(groupDraft)
    setIncludePaid(includePaidDraft)
    setIsFilterOpen(false)
  }

  function resetFilters() {
    setSearch('')
    setClassFilter('all')
    setSectionFilter('all')
    setGroupFilter('all')
    setIncludePaid(false)
    setSearchDraft('')
    setClassDraft('all')
    setSectionDraft('all')
    setGroupDraft('all')
    setIncludePaidDraft(false)
    setIsFilterOpen(false)
  }

  function toggleStudent(id) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAllVisible() {
    setSelectedIds((current) => {
      const next = new Set(current)
      const shouldSelect = visibleStudents.some((student) => !next.has(student.id))
      visibleStudents.forEach((student) => shouldSelect ? next.add(student.id) : next.delete(student.id))
      return next
    })
  }

  function setAmount(studentId, key, value) {
    setAmounts((current) => ({ ...current, [studentId]: { ...current[studentId], [key]: value } }))
  }

  async function printVouchers() {
    if (!selectedStudents.length || !month) return
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      toast.error('Allow pop-ups to open the voucher print preview.')
      return
    }

    setIsPrinting(true)
    printWindow.document.open()
    printWindow.document.write('<!doctype html><html><head><title>Preparing fee vouchers</title></head><body style="font-family:system-ui;padding:32px;color:#12202b">Preparing voucher serial numbers...</body></html>')
    printWindow.document.close()

    try {
      const result = await apiRequest('/fees/vouchers/serials', {
        method: 'POST',
        token: auth.token,
        body: JSON.stringify({ month, studentIds: selectedStudents.map((student) => student.id) }),
      })
      const voucherNumbers = Object.fromEntries((result.data || []).map((voucher) => [voucher.studentId, voucher.voucherNo]))
      printWindow.document.open()
      printWindow.document.write(buildVoucherPrintDocument(selectedStudents, month, issueDate, dueDate, amounts, voucherNumbers))
      printWindow.addEventListener('load', () => {
        printWindow.focus()
        window.setTimeout(() => printWindow.print(), 350)
      }, { once: true })
      printWindow.document.close()
      toast.success('Voucher print preview opened.')
    } catch (error) {
      printWindow.close()
      toast.error(error.message || 'Unable to open voucher print preview.')
    } finally {
      setIsPrinting(false)
    }
  }

  return (
    <div className="page-layout fee-vouchers-page">
      <PageHeader
        title="Fee Vouchers"
        subtitle="Prepare and print clear monthly fee vouchers for all students or a selected group."
        action={(
          <button type="button" className="primary-button" disabled={!selectedStudents.length || !month || isPrinting} onClick={printVouchers}>
            <Printer size={16} /> {isPrinting ? 'Preparing vouchers...' : `Print ${selectedStudents.length ? `${selectedStudents.length} A4 sheet${selectedStudents.length === 1 ? '' : 's'}` : 'vouchers'}`}
          </button>
        )}
      />

      <section className="fee-voucher-controls" aria-label="Voucher dates">
        <label><span>Fee month</span><input type="month" value={month} onChange={(event) => {
          setMonth(event.target.value)
          setClassFilter('all')
          setSectionFilter('all')
          setGroupFilter('all')
          setSelectedIds(new Set())
          setAmounts({})
        }} /></label>
        <label><span>Issue date</span><input type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} /></label>
        <label><span>Due date</span><input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
      </section>

      <section className="panel-shell fee-voucher-selection">
        <div className="fee-voucher-selection-head">
          <div><UsersRound size={17} /><strong>{selectedStudents.length} selected</strong><span>of {visibleStudents.length} matching students</span></div>
          <div className="fee-voucher-selection-actions">
            <button type="button" className="toolbar-button" onClick={openFilters} disabled={isLoading}>
              <SlidersHorizontal size={14} /> Filters <span className="filter-number">{filterCount}</span>
            </button>
            <button type="button" className="secondary-button" onClick={toggleAllVisible} disabled={!visibleStudents.length}>
              {visibleStudents.length && visibleStudents.every((student) => selectedIds.has(student.id)) ? 'Clear visible' : 'Select visible'}
            </button>
          </div>
        </div>
        {isLoading ? <PanelLoader label="Loading students" /> : (
          <div className="fee-voucher-table-scroll">
            <table className="data-table fee-voucher-selection-table">
              <thead><tr><th><span className="sr-only">Select</span></th><th>Student</th><th>Class / section / group</th><th>Previous balance</th><th>Admission fee</th><th>Monthly fee</th><th>Late fee</th><th>Received</th></tr></thead>
              <tbody>
                {visibleStudents.map((student) => (
                  <tr key={student.id} className={selectedIds.has(student.id) ? 'is-selected' : ''}>
                    <td><input type="checkbox" aria-label={`Select ${student.name}`} checked={selectedIds.has(student.id)} onChange={() => toggleStudent(student.id)} /></td>
                    <td><span className="student-name">{student.name}</span><small>{student.rollNo} · {student.parentName}</small></td>
                    <td>{[student.className, getSectionFromClassName(student.className) ? `Section ${getSectionFromClassName(student.className)}` : '', student.group].filter(Boolean).join(' · ')}</td>
                    {['previousBalance', 'admissionFee', 'monthlyFee', 'lateFee', 'receivedAmount'].map((key) => (
                      <td key={key}><input className="fee-voucher-amount-input" type="number" min="0" step="1" aria-label={`${key} for ${student.name}`} value={amounts[student.id]?.[key] ?? (key === 'previousBalance' ? student.previousBalance : key === 'monthlyFee' ? student.monthlyFee : key === 'lateFee' ? 100 : key === 'receivedAmount' ? student.currentPaidAmount : 0)} onChange={(event) => setAmount(student.id, key, event.target.value)} /></td>
                    ))}
                  </tr>
                ))}
                {!visibleStudents.length ? <tr><td colSpan={8} className="empty-table-copy">No active students match this search.</td></tr> : null}
              </tbody>
            </table>
          </div>
        )}
        <div className="fee-voucher-selection-foot"><Link to="/fees" className="qr-back-button"><ArrowLeft size={15} /> Back to Fees</Link><span>Monthly fee is prefilled from each student profile. Amounts can be adjusted before printing.</span></div>
      </section>

      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onReset={resetFilters}
        onApply={applyFilters}
      >
        <label className="drawer-field">
          <span>Student</span>
          <input type="search" value={searchDraft} placeholder="Name, roll no, parent, class, or group" onChange={(event) => setSearchDraft(event.target.value)} />
        </label>
        <Select label="Class" options={[{ label: 'All classes', value: 'all' }, ...classOptions.map((value) => ({ label: value, value }))]} value={classDraft} onChange={(value) => {
          setClassDraft(value)
          setSectionDraft('all')
          setGroupDraft('all')
        }} />
        <Select label="Section" options={[{ label: 'All sections', value: 'all' }, ...sectionOptions.map((value) => ({ label: `Section ${value}`, value }))]} value={sectionDraft} onChange={(value) => {
          setSectionDraft(value)
          setGroupDraft('all')
        }} />
        <Select label="Group" options={[{ label: 'All groups', value: 'all' }, ...groupOptions.map((value) => ({ label: value, value }))]} value={groupDraft} onChange={setGroupDraft} />
        <label className="drawer-checkbox-field">
          <input type="checkbox" checked={includePaidDraft} onChange={(event) => setIncludePaidDraft(event.target.checked)} />
          <span>Include students whose fee month is already paid</span>
        </label>
      </FilterDrawer>

    </div>
  )
}

export default FeeVouchersPage
