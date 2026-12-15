/* Invoice page print button. External file so the CSP needs no
   'unsafe-inline' for scripts (no inline onclick on the invoice). */
document.addEventListener('DOMContentLoaded', function () {
  var b = document.getElementById('invoicePrint');
  if (b) b.addEventListener('click', function () { window.print(); });
});
