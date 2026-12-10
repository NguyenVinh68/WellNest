// Áp giao diện sáng/tối trước khi React chạy để không bị nháy màu.
// Là tệp riêng (không inline) vì CSP production là script-src 'self'.
try { var t = JSON.parse(localStorage.getItem("wellnest-theme") || '"system"'); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; } catch (e) {}
