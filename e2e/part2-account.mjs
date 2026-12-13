import { chromium, BASE, OUT, ctxOpts, check, step, watch, axe, overflowX, results } from "./lib.mjs";
import fs from "node:fs";

const browser = await chromium.launch();
const sink = [];
const email = `e2e-${Date.now()}@example.com`;
const PW1 = "matkhau-dai-123", PW2 = "matkhau-moi-456";
const jsonOf = async (page) => {
  await page.goto(BASE + "/settings");
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Sao lưu JSON" }).click()]);
  const f = OUT + `dl-${Math.random().toString(36).slice(2)}.json`;
  await d.saveAs(f);
  return JSON.parse(fs.readFileSync(f, "utf8"));
};
const toast = (page, t) => page.locator("[data-sonner-toast]").filter({ hasText: t }).first();
async function login(page, em, pw) {
  await page.goto(BASE + "/login");
  await page.locator("#a-email").fill(em); await page.locator("#a-pw").fill(pw);
  await page.getByRole("button", { name: "Đăng nhập" }).last().click();
  await page.getByText("Đăng nhập với " + em).first().waitFor({ state: "attached", timeout: 1 }).catch(() => {});
  await page.waitForURL(u => !u.pathname.startsWith("/login"), { timeout: 8000 });
}

const ctxA = await browser.newContext({ ...ctxOpts, viewport: { width: 1280, height: 860 } });
const A = await ctxA.newPage();
watch(A, "A", sink);

let guestJson;
await step("guest→account: nạp dữ liệu mẫu rồi đăng ký", async () => {
  await A.goto(BASE + "/settings");
  await A.getByRole("button", { name: /Thêm dữ liệu mẫu/ }).click();
  await A.getByRole("button", { name: "Thêm dữ liệu mẫu" }).last().click();
  await toast(A, "dữ liệu mẫu").waitFor({ timeout: 6000 });
  guestJson = await jsonOf(A);
  await A.goto(BASE + "/register");
  await A.locator("#a-name").fill("Vinh Test");
  await A.locator("#a-email").fill(email);
  await A.locator("#a-pw").fill(PW1);
  await A.getByRole("button", { name: "Tạo tài khoản" }).last().click();
  await A.getByRole("heading", { name: "Chuyển dữ liệu trên thiết bị này?" }).waitFor({ timeout: 8000 });
  await A.screenshot({ path: OUT + "09-import-offer.png" });
  await A.getByRole("button", { name: "Chuyển vào tài khoản" }).click();
  await toast(A, "Đã chuyển").waitFor({ timeout: 10000 });
  check("account: đăng ký + chuyển dữ liệu khách vào tài khoản", true);
});

await step("account: dữ liệu khớp sau chuyển + còn sau reload", async () => {
  await A.goto(BASE + "/login");
  await A.waitForURL(u => u.pathname === "/", { timeout: 5000 });
  check("account: đã đăng nhập mà vào /login thì được đưa về trang chủ", true);
  await A.reload();
  const j = await jsonOf(A);
  check("account: số nhật ký/giấc ngủ/lượt thói quen khớp dữ liệu khách", j.journal.length === guestJson.journal.length && j.sleep.length === guestJson.sleep.length && j.habitLogs.length === guestJson.habitLogs.length, `journal ${guestJson.journal.length}→${j.journal.length}, sleep ${guestJson.sleep.length}→${j.sleep.length}, logs ${guestJson.habitLogs.length}→${j.habitLogs.length}, habits ${guestJson.habits.length}→${j.habits.length}`);
  const ls = await A.evaluate(() => { try { return JSON.parse(localStorage.getItem("wellnest-guest-v2") || "{}").journal?.length ?? 0; } catch { return -1; } });
  check("account: dữ liệu khách trên thiết bị đã được dọn sau khi chuyển", ls === 0, `còn ${ls} mục`);
  await A.screenshot({ path: OUT + "10-settings-account.png", fullPage: true });
});

await step("account: ghi bù ngày cũ, sửa không đổi ngày (múi giờ)", async () => {
  await A.goto(BASE + "/journal");
  const d5 = await A.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 5); const p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; });
  await A.getByRole("button", { name: /Viết nhật ký/ }).first().click();
  await A.locator("#j-date").fill(d5);
  await A.locator("#j-title").fill("Ghi bù năm ngày trước (server)");
  await A.getByRole("button", { name: "Lưu nhật ký" }).click();
  await toast(A, "Đã lưu nhật ký").waitFor({ timeout: 5000 });
  await A.getByText("Ghi bù năm ngày trước (server)").first().click();
  check("account: ngày hiển thị khi mở lại = ngày đã nhập", (await A.locator("#j-date").inputValue()) === d5, d5);
  await A.locator("#j-body").fill("sửa lần hai");
  await A.getByRole("button", { name: "Lưu thay đổi" }).click();
  await toast(A, "Đã cập nhật").waitFor({ timeout: 5000 });
  await A.reload();
  await A.getByText("Ghi bù năm ngày trước (server)").first().click();
  check("account: sau reload mục vẫn ở ngày " + d5, (await A.locator("#j-date").inputValue()) === d5);
  await A.keyboard.press("Escape");
});

await step("account: bấm nhanh bộ đếm khi mạng chậm vẫn đúng thứ tự", async () => {
  let n = 0;
  await A.route("**/api/trpc/habits.setCount*", async route => { if (n++ === 0) await new Promise(r => setTimeout(r, 500)); await route.continue(); });
  await A.goto(BASE + "/");
  // đặt về 0 trước
  const waterText = A.locator("li", { hasText: "Uống nước" }).first();
  const cur = Number((await waterText.innerText()).match(/(\d+)\/8/)?.[1] ?? 0);
  for (let i = 0; i < cur; i++) await A.getByRole("button", { name: "Giảm Uống nước" }).click();
  n = 0;
  for (let i = 0; i < 5; i++) await A.getByRole("button", { name: /Thêm 1 cốc cho Uống nước/ }).click({ delay: 0 });
  await A.getByText("5/8 cốc").first().waitFor({ timeout: 3000 });
  await A.waitForTimeout(1800);
  await A.unroute("**/api/trpc/habits.setCount*");
  await A.reload();
  await A.getByText("5/8 cốc").first().waitFor({ timeout: 5000 });
  check("account: 5 lần bấm nhanh + request đầu chậm → máy chủ cũng lưu 5/8", true);
});

await step("account: cài đặt lưu lên máy chủ + giao diện tối", async () => {
  await A.goto(BASE + "/settings");
  await A.locator("#s-goal").fill("7.5");
  await A.getByRole("radio", { name: "Tối" }).click();
  await A.getByRole("button", { name: "Lưu thay đổi" }).click();
  await toast(A, "Đã lưu cài đặt").waitFor({ timeout: 5000 });
  await A.reload();
  check("account: mục tiêu ngủ 7,5 giờ còn sau reload", (await A.locator("#s-goal").inputValue()) === "7.5");
  check("account: data-theme=dark được áp dụng", (await A.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  await A.getByRole("radio", { name: "Theo thiết bị" }).click();
  await A.getByRole("button", { name: "Lưu thay đổi" }).click();
  await toast(A, "Đã lưu cài đặt").waitFor({ timeout: 5000 });
  const nm = A.locator("#s-name"); await nm.fill("Vinh Quang"); await A.getByRole("button", { name: "Cập nhật" }).click();
  await toast(A, "tên hiển thị").waitFor({ timeout: 5000 });
  check("account: đổi tên hiển thị", true);
});

await step("AI: bản giả lập, quota, không rò email", async () => {
  await A.goto(BASE + "/insights");
  const btn = A.getByRole("button", { name: /Nhờ AI viết lại/ });
  await btn.waitFor({ timeout: 6000 });
  await btn.click();
  await A.getByText("Bản AI giả lập cho kiểm thử.").first().waitFor({ timeout: 8000 });
  check("AI: hiển thị bản AI sau khi bấm", true);
  const seen = await (await fetch("http://127.0.0.1:4010/__seen")).json();
  const last = seen.at(-1);
  const prompt = JSON.stringify(last.body.messages);
  check("AI: gọi đúng khóa API + mô hình + URL", last.key === "fake-key" && last.url.includes("/v1/messages") && last.body.model === "claude-sonnet-5-5", `${last.url} ${last.body.model}`);
  check("AI: prompt không chứa email hay tên tài khoản", !prompt.includes(email) && !prompt.includes("Vinh Quang"), "");
  check("AI: dữ liệu người dùng được bọc <du_lieu>", prompt.includes("<du_lieu>"));
  await A.getByRole("button", { name: "Xem bản tóm tắt gốc" }).click();
  await A.reload();
  await A.getByText(/Các bản AI đã viết \(1\)/).waitFor({ timeout: 6000 });
  check("AI: lịch sử lưu lại sau reload", true);
  for (let i = 0; i < 2; i++) { await A.getByRole("button", { name: /Nhờ AI viết lại/ }).click(); await A.getByText(/Do AI viết lúc/).waitFor({ timeout: 8000 }); await A.getByRole("button", { name: "Xem bản tóm tắt gốc" }).click(); }
  await A.waitForTimeout(300);
  check("AI: hết hạn mức (3/3) thì nút bị khóa", await A.getByRole("button", { name: /Nhờ AI viết lại/ }).isDisabled());
  await A.screenshot({ path: OUT + "11-insights-ai.png", fullPage: true });
});

let shareLink, shareLink2;
const ctxB = await browser.newContext({ ...ctxOpts, viewport: { width: 1100, height: 800 } });
const B = await ctxB.newPage();
watch(B, "B(người xem)", sink);
await step("chia sẻ: tạo liên kết, mở bằng người lạ", async () => {
  await A.goto(BASE + "/share");
  await A.locator("#sh-label").fill("Gửi bác sĩ Lan");
  await A.getByRole("button", { name: "Tạo liên kết" }).click();
  const input = A.getByRole("textbox", { name: "Liên kết chia sẻ" });
  await input.waitFor({ timeout: 6000 });
  shareLink = await input.inputValue();
  check("chia sẻ: liên kết dạng /share/<token dài>", /\/share\/[A-Za-z0-9_-]{40,}$/.test(shareLink), shareLink.slice(0, 50) + "…");
  const resp = await B.goto(shareLink);
  await B.getByRole("heading", { name: "Gửi bác sĩ Lan" }).waitFor({ timeout: 8000 });
  const h = resp.headers();
  check("chia sẻ: header no-store + noindex + no-referrer", /no-store/.test(h["cache-control"] ?? "") && /noindex/.test((h["x-robots-tag"] ?? "")) && h["referrer-policy"] === "no-referrer", JSON.stringify({ cc: h["cache-control"], robots: h["x-robots-tag"], ref: h["referrer-policy"] }));
  check("chia sẻ: có meta robots noindex trong trang", (await B.locator('meta[name=robots]').getAttribute("content"))?.includes("noindex"));
  const body = await B.locator("body").innerText();
  check("chia sẻ: mặc định KHÔNG lộ nội dung nhật ký", !body.includes("Ghi bù năm ngày trước") && !(await B.getByRole("heading", { name: "Nhật ký" }).count()));
  check("chia sẻ: người xem không thấy email của chủ", !body.includes(email) && !body.includes("Vinh Quang"));
  check("chia sẻ: người xem không có thanh điều hướng/tài khoản", (await B.getByRole("navigation").count()) === 0);
  await B.screenshot({ path: OUT + "12-shared-view.png", fullPage: true });
  const ls = await B.evaluate(() => Object.keys(localStorage));
  check("chia sẻ: trang người xem không ghi dữ liệu vào localStorage", ls.every(k => !k.startsWith("wellnest-guest")), JSON.stringify(ls));
});
await step("chia sẻ: liên kết có nội dung nhật ký, thu hồi, hết hiệu lực", async () => {
  await A.goto(BASE + "/share");
  await A.locator("#sh-label").fill("Cho huấn luyện viên");
  await A.getByText("Nội dung nhật ký").click();
  await A.getByRole("button", { name: "Tạo liên kết" }).click();
  shareLink2 = await A.getByRole("textbox", { name: "Liên kết chia sẻ" }).inputValue();
  await B.goto(shareLink2);
  await B.getByRole("heading", { name: "Cho huấn luyện viên" }).waitFor({ timeout: 8000 });
  check("chia sẻ: khi bật nội dung nhật ký thì có mục Nhật ký", (await B.getByRole("heading", { name: "Nhật ký" }).count()) === 1);
  // thu hồi liên kết 1
  await A.goto(BASE + "/share");
  await A.locator("li", { hasText: "Gửi bác sĩ Lan" }).getByRole("button", { name: "Thu hồi" }).click();
  await toast(A, "Đã thu hồi").waitFor({ timeout: 5000 });
  await B.goto(shareLink);
  await B.getByText("Không mở được").waitFor({ timeout: 6000 });
  check("chia sẻ: liên kết đã thu hồi không mở được", true);
  await B.goto(BASE + "/share/" + "a".repeat(43));
  await B.getByText("Không mở được").waitFor({ timeout: 6000 });
  check("chia sẻ: token giả không mở được", true);
  await A.reload();
  const txt = await A.locator("li", { hasText: "Cho huấn luyện viên" }).innerText();
  check("chia sẻ: danh sách hiện lượt xem", /[1-9]\d* lượt xem/.test(txt), txt.replace(/\n/g, " | "));
});

await step("an toàn: người dùng khác không thấy dữ liệu của A", async () => {
  const ctxC = await browser.newContext({ ...ctxOpts });
  const C = await ctxC.newPage(); watch(C, "C", sink);
  await C.goto(BASE + "/register");
  await C.locator("#a-name").fill("Người thứ hai");
  await C.locator("#a-email").fill("c-" + email); await C.locator("#a-pw").fill(PW1);
  await C.getByRole("button", { name: "Tạo tài khoản" }).last().click();
  await C.waitForURL(u => u.pathname === "/story", { timeout: 8000 }); // đăng ký xong mở câu chuyện trước
  await C.goto(BASE + "/journal");
  await C.getByText("Trang đầu tiên còn trống").waitFor({ timeout: 6000 });
  check("an toàn: tài khoản mới không thấy nhật ký của A", true);
  await C.goto(BASE + "/share");
  await C.getByText("Chưa có liên kết nào.").waitFor({ timeout: 6000 });
  check("an toàn: tài khoản mới không thấy liên kết chia sẻ của A", true);
  const r = await C.evaluate(async () => { const x = await fetch("/api/trpc/data.all", { credentials: "include" }); return x.status; });
  check("an toàn: người chưa đăng nhập gọi API riêng tư bị 401", await (async () => { const c2 = await browser.newContext(); const p = await c2.newPage(); await p.goto(BASE + "/"); const s = await p.evaluate(async () => (await fetch("/api/trpc/data.all")).status); await c2.close(); return s === 401; })(), `status`);
  const csrf = await C.evaluate(async () => { const x = await fetch("/api/trpc/auth.logout", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: "{}" }); return x.status; });
  await ctxC.close();
});

let ctxD, D;
await step("bảo mật: đổi mật khẩu đăng xuất thiết bị khác", async () => {
  ctxD = await browser.newContext({ ...ctxOpts }); D = await ctxD.newPage(); watch(D, "D", sink);
  await login(D, email, PW1);
  await D.goto(BASE + "/settings");
  await D.getByText("Đăng nhập với " + email).waitFor({ timeout: 6000 });
  await A.goto(BASE + "/settings");
  await A.locator("#s-pw1").fill("sai-mat-khau"); await A.locator("#s-pw2").fill(PW2);
  await A.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await toast(A, "chưa đúng").waitFor({ timeout: 5000 });
  check("bảo mật: đổi mật khẩu với mật khẩu cũ sai bị từ chối", true);
  await A.locator("#s-pw1").fill(PW1);
  await A.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await toast(A, "Đã đổi mật khẩu").waitFor({ timeout: 8000 });
  await A.reload();
  check("bảo mật: thiết bị vừa đổi vẫn đăng nhập", await A.getByText("Đăng nhập với " + email).waitFor({ timeout: 6000 }).then(() => true, () => false));
  await D.reload();
  await D.getByText("Chế độ khách").first().waitFor({ timeout: 8000 });
  check("bảo mật: thiết bị cũ bị đăng xuất sau khi đổi mật khẩu", true);
});

await step("đăng nhập: sai mật khẩu / mật khẩu cũ / mật khẩu mới", async () => {
  await login(D, email, PW2);
  check("đăng nhập bằng mật khẩu mới thành công", true);
  const E = await (await browser.newContext({ ...ctxOpts })).newPage();
  await E.goto(BASE + "/login");
  await E.locator("#a-email").fill(email); await E.locator("#a-pw").fill(PW1);
  await E.getByRole("button", { name: "Đăng nhập" }).last().click();
  const msg = await E.getByRole("alert").first().innerText();
  check("đăng nhập bằng mật khẩu cũ bị từ chối, thông báo không lộ chi tiết", /chưa đúng|không đúng|sai/i.test(msg), msg);
  await E.context().close();
});

// ── Di động + tối + a11y trên tài khoản có dữ liệu ──
const pages = [["/", "today"], ["/journal", "journal"], ["/sleep", "sleep"], ["/habits", "habits"], ["/insights", "insights"], ["/share", "share"], ["/settings", "settings"]];
await step("di động 390px: không tràn ngang, ảnh chụp, a11y", async () => {
  const ctxM = await browser.newContext({ ...ctxOpts, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const M = await ctxM.newPage(); watch(M, "mobile", sink);
  await login(M, email, PW2);
  for (const [p, name] of pages) {
    await M.goto(BASE + p); await M.waitForTimeout(600);
    const ox = await overflowX(M);
    check(`di động ${p}: không tràn ngang`, ox <= 0, ox > 0 ? `${ox}px` : "");
    await M.screenshot({ path: OUT + `m-${name}.png`, fullPage: true });
    const v = (await axe(M)).filter(x => ["critical", "serious"].includes(x.impact));
    check(`di động ${p}: axe không có lỗi nghiêm trọng`, v.length === 0, v.map(x => `${x.id}(${x.n}): ${x.sample}`).join(" ; ").slice(0, 300));
  }
  await M.goto(BASE + "/"); await M.getByRole("button", { name: "Thêm", exact: true }).click();
  await M.screenshot({ path: OUT + "m-more-menu.png" });
  await M.waitForTimeout(300);
  await M.screenshot({ path: OUT + "m-more-menu.png" });
  await M.getByRole("link", { name: "Chia sẻ" }).click();
  check("di động: menu 'Thêm' mở được trang Chia sẻ", await M.getByRole("heading", { name: "Chia sẻ", level: 1 }).waitFor({ timeout: 6000 }).then(() => true, () => false));
  await ctxM.close();
});
await step("giao diện tối: tương phản (axe) + ảnh chụp", async () => {
  const ctxK = await browser.newContext({ ...ctxOpts, colorScheme: "dark", viewport: { width: 1280, height: 860 } });
  const K = await ctxK.newPage(); watch(K, "dark", sink);
  await login(K, email, PW2);
  for (const [p, name] of pages) {
    await K.goto(BASE + p); await K.waitForTimeout(600);
    await K.screenshot({ path: OUT + `d-${name}.png`, fullPage: true });
    const v = (await axe(K)).filter(x => ["critical", "serious"].includes(x.impact));
    check(`tối ${p}: axe không có lỗi nghiêm trọng (gồm tương phản)`, v.length === 0, v.map(x => `${x.id}(${x.n}): ${x.sample}`).join(" ; ").slice(0, 300));
  }
  await ctxK.close();
});
await step("sáng desktop: a11y tất cả trang", async () => {
  for (const [p] of pages) {
    await A.goto(BASE + p); await A.waitForTimeout(500);
    const v = (await axe(A)).filter(x => ["critical", "serious"].includes(x.impact));
    check(`sáng ${p}: axe không có lỗi nghiêm trọng`, v.length === 0, v.map(x => `${x.id}(${x.n}): ${x.sample}`).join(" ; ").slice(0, 300));
  }
});

await step("xóa tài khoản", async () => {
  await A.goto(BASE + "/settings");
  await A.getByRole("button", { name: "Xóa tài khoản…" }).click();
  await A.locator("#s-delpw").fill("sai");
  await A.locator("dialog[open]").getByRole("button", { name: "Xóa tài khoản" }).click();
  await toast(A, "chưa đúng").waitFor({ timeout: 5000 });
  check("xóa tài khoản: sai mật khẩu bị từ chối", true);
  await A.locator("#s-delpw").fill(PW2);
  await A.locator("dialog[open]").getByRole("button", { name: "Xóa tài khoản" }).click();
  await toast(A, "Đã xóa tài khoản").waitFor({ timeout: 8000 });
  await B.goto(shareLink2);
  await B.getByText("Không mở được").waitFor({ timeout: 6000 });
  check("xóa tài khoản: liên kết chia sẻ của tài khoản cũng hết hiệu lực", true);
  const E = await (await browser.newContext({ ...ctxOpts })).newPage();
  await E.goto(BASE + "/login"); await E.locator("#a-email").fill(email); await E.locator("#a-pw").fill(PW2);
  await E.getByRole("button", { name: "Đăng nhập" }).last().click();
  await E.getByRole("alert").first().waitFor({ timeout: 6000 });
  check("xóa tài khoản: không đăng nhập lại được", true);
});

fs.writeFileSync(OUT + "console-account.txt", sink.join("\n"));
const http4 = sink.filter(s => /HTTP 4\d\d/.test(s));
const unexpected4 = http4.filter(s => !/auth\.(login|changePassword|deleteAccount)|data\.all/.test(s));
check("account: mọi HTTP 4xx đều thuộc lỗi có chủ đích (sai mật khẩu…)", unexpected4.length === 0, unexpected4.slice(0, 4).join(" | ") + ` (tổng 4xx: ${http4.length})`);
const noise = sink.filter(s => !/HTTP 4\d\d|Failed to load resource: the server responded with a status of 4\d\d/.test(s));
check("account: không có lỗi console/CSP bất ngờ", noise.length === 0, noise.slice(0, 5).join(" | "));
await browser.close();
fs.writeFileSync(OUT + "part2.json", JSON.stringify(results, null, 1));
console.log(`\n${results.filter(r => r.ok).length}/${results.length} pass`);
