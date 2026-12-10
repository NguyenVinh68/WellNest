import { chromium, BASE, OUT, ctxOpts, check, step, watch, axe, overflowX, results } from "./lib.mjs";
import fs from "node:fs";

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...ctxOpts, viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const sink = [];
watch(page, "guest", sink);
const toast = (t) => page.locator("[data-sonner-toast]").filter({ hasText: t }).first();

await step("guest: trang Hôm nay mở được", async () => {
  await page.goto(BASE + "/");
  await page.getByRole("heading", { name: "Hôm nay bạn thấy thế nào?" }).waitFor({ timeout: 8000 });
  check("guest: trang Hôm nay mở được, có nhãn chế độ khách", await page.getByText("Chế độ khách").first().isVisible());
  await page.screenshot({ path: OUT + "01-today-guest.png" });
});

await step("guest: check-in cảm xúc", async () => {
  await page.getByRole("radio", { name: /Bình yên/ }).click();
  await page.getByText("Đã ghi bình yên").waitFor({ timeout: 4000 });
  await page.getByRole("radiogroup", { name: "Năng lượng" }).getByRole("radio", { name: "4/5" }).click();
  check("guest: check-in cảm xúc + năng lượng", await page.getByRole("radiogroup", { name: "Năng lượng" }).getByRole("radio", { name: "4/5" }).getAttribute("aria-checked") === "true");
});

await step("guest: bộ đếm thói quen + lưu qua reload", async () => {
  const plus = page.getByRole("button", { name: /Thêm 1 cốc cho Uống nước/ });
  for (let i = 0; i < 3; i++) await plus.click();
  await page.getByText("3/8 cốc").waitFor({ timeout: 3000 });
  await page.reload();
  await page.getByText("3/8 cốc").waitFor({ timeout: 5000 });
  check("guest: thói quen 3/8 cốc còn nguyên sau reload", true);
  await page.getByRole("button", { name: "Giảm Uống nước" }).click();
  check("guest: nút giảm hoạt động (2/8)", await page.getByText("2/8 cốc").isVisible());
});

await step("guest: viết nhật ký + ngày cũ + tìm kiếm không dấu", async () => {
  await page.goto(BASE + "/journal");
  await page.getByRole("button", { name: /Viết nhật ký/ }).first().click();
  await page.locator("#j-title").fill("Buổi chiều yên tĩnh");
  await page.locator("#j-body").fill("Đi dạo quanh hồ, đầu óc nhẹ hẳn.");
  await page.locator("#j-tags").fill("đi bộ, hồ tây");
  await page.getByRole("radio", { name: /Vui vẻ/ }).last().click();
  await page.getByRole("button", { name: "Lưu nhật ký" }).click();
  await page.getByText("Buổi chiều yên tĩnh").first().waitFor({ timeout: 4000 });
  // ngày cũ
  const y = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 3); const p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; });
  await page.getByRole("button", { name: /Viết nhật ký/ }).first().click();
  await page.locator("#j-date").fill(y);
  await page.locator("#j-title").fill("Ghi bù ba ngày trước");
  await page.getByRole("button", { name: "Lưu nhật ký" }).click();
  await page.getByText("Ghi bù ba ngày trước").first().waitFor({ timeout: 4000 });
  // sửa không đổi ngày
  await page.getByText("Ghi bù ba ngày trước").first().click();
  await page.locator("#j-body").fill("đã sửa nội dung");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await page.getByText("đã sửa nội dung").first().waitFor({ timeout: 4000 });
  const rows = await page.locator("ul.ruled li").allInnerTexts();
  const idxOld = rows.findIndex(r => r.includes("Ghi bù ba ngày trước"));
  const idxNew = rows.findIndex(r => r.includes("Buổi chiều yên tĩnh"));
  check("guest: sửa mục cũ không bị đẩy lên hôm nay (thứ tự giữ nguyên)", idxOld > idxNew && idxOld >= 0, `old@${idxOld} new@${idxNew}`);
  await page.getByRole("searchbox", { name: "Tìm trong nhật ký" }).fill("yen tinh");
  check("guest: tìm không dấu 'yen tinh' thấy 'yên tĩnh'", (await page.locator("ul.ruled li").count()) === 1);
  await page.getByRole("searchbox", { name: "Tìm trong nhật ký" }).fill("");
  const tagChip = page.getByRole("group", { name: "Lọc theo nhãn" }).getByRole("button", { name: /#hồ tây/ });
  await tagChip.click();
  check("guest: lọc theo nhãn #hồ tây", (await page.locator("ul.ruled li").count()) === 1);
  await tagChip.click();
});

await step("guest: giấc ngủ + kiểm tra đầu vào", async () => {
  await page.goto(BASE + "/sleep");
  await page.getByRole("button", { name: /Ghi giấc ngủ|Ghi đêm đầu tiên/ }).first().click();
  await page.locator("#s-bed").fill("23:00"); await page.locator("#s-wake").fill("23:00");
  await page.getByRole("button", { name: "Lưu giấc ngủ" }).click();
  const err = await page.getByRole("alert").first().innerText().catch(() => "");
  check("guest: giờ ngủ = giờ dậy bị từ chối", /khác|trùng|giống/i.test(err) || err.length > 0, err);
  await page.locator("#s-wake").fill("06:30");
  await page.getByText("8 giờ 30 phút").first().waitFor({ timeout: 3000 }).catch(() => {});
  await page.getByRole("button", { name: "Lưu giấc ngủ" }).click();
  await page.getByText(/23:00 → 06:30/).first().waitFor({ timeout: 4000 });
  check("guest: lưu giấc ngủ 23:00→06:30", true);
});

await step("guest: tạo thói quen theo lịch", async () => {
  await page.goto(BASE + "/habits");
  await page.getByRole("button", { name: /Thói quen mới/ }).click();
  await page.locator("#h-name").fill("Kéo giãn 10 phút");
  await page.getByRole("button", { name: /Lưu|Thêm thói quen/ }).last().click();
  await page.getByRole("heading", { name: "Kéo giãn 10 phút" }).waitFor({ timeout: 4000 });
  check("guest: tạo thói quen mới", true);
});

await step("guest: dữ liệu mẫu → biểu đồ", async () => {
  await page.goto(BASE + "/settings");
  await page.getByRole("button", { name: /Thêm dữ liệu mẫu/ }).click();
  await page.getByRole("button", { name: "Thêm dữ liệu mẫu" }).last().click();
  await toast("dữ liệu mẫu").waitFor({ timeout: 6000 });
  for (const [p, shot] of [["/", "02-today-demo"], ["/habits", "03-habits-demo"], ["/sleep", "04-sleep-demo"], ["/insights", "05-insights-demo"], ["/journal", "06-journal-demo"]]) {
    await page.goto(BASE + p);
    await page.waitForTimeout(500);
    await page.screenshot({ path: OUT + shot + ".png", fullPage: true });
    const ox = await overflowX(page);
    if (ox > 0) check(`desktop ${p}: không tràn ngang`, false, `${ox}px`);
  }
  check("guest: dữ liệu mẫu nạp xong, các trang vẽ được", true);
});

await step("guest: xuất Excel + JSON", async () => {
  await page.goto(BASE + "/settings");
  const [dx] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "Xuất Excel" }).click()]);
  await dx.saveAs(OUT + "export.xlsx");
  const [dj] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: "Sao lưu JSON" }).click()]);
  await dj.saveAs(OUT + "export.json");
  const j = JSON.parse(fs.readFileSync(OUT + "export.json", "utf8"));
  check("guest: JSON xuất ra có version 2 + dữ liệu", j.version === 2 && j.journal.length > 50 && j.sleep.length > 40, `journal=${j.journal.length} sleep=${j.sleep.length} habits=${j.habits.length}`);
  check("guest: Excel tải được (tên tệp " + dx.suggestedFilename() + ")", fs.statSync(OUT + "export.xlsx").size > 3000);
});

await step("guest: nhập lại JSON (gộp) không nhân đôi", async () => {
  const before = JSON.parse(fs.readFileSync(OUT + "export.json", "utf8"));
  await page.locator('input[type=file]').setInputFiles(OUT + "export.json");
  await page.getByRole("button", { name: "Gộp vào dữ liệu hiện có" }).click();
  await toast("Đã nhập").waitFor({ timeout: 6000 });
  await page.getByRole("button", { name: "Sao lưu JSON" }).waitFor();
  const [dj] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Sao lưu JSON" }).click()]);
  await dj.saveAs(OUT + "export2.json");
  const after = JSON.parse(fs.readFileSync(OUT + "export2.json", "utf8"));
  check("guest: nhập gộp lại cùng tệp không nhân đôi", after.journal.length === before.journal.length && after.sleep.length === before.sleep.length && after.habitLogs.length === before.habitLogs.length, `${before.journal.length}→${after.journal.length}`);
});

await step("guest: nhập tệp WellNote cũ + tệp rác", async () => {
  fs.writeFileSync(OUT + "legacy.json", JSON.stringify([
    { kind: "journal", date: "2026-11-02", title: "Từ bản cũ", body: "xin chào", mood: "Bình yên" },
    { kind: "sleep", date: "2026-11-02", sleepHours: 7.5, quality: 4 },
    { kind: "habit", date: "2026-11-02", habitId: "water", completed: true },
  ]));
  await page.locator('input[type=file]').setInputFiles(OUT + "legacy.json");
  await page.getByText("định dạng WellNote cũ").waitFor({ timeout: 4000 });
  await page.getByRole("button", { name: "Gộp vào dữ liệu hiện có" }).click();
  await toast("Đã nhập").waitFor({ timeout: 6000 });
  check("guest: nhập được tệp WellNote cũ", true);
  fs.writeFileSync(OUT + "junk.json", "{not json");
  await page.locator('input[type=file]').setInputFiles(OUT + "junk.json");
  await toast("không phải JSON").waitFor({ timeout: 4000 });
  check("guest: tệp rác báo lỗi thân thiện", true);
});

await page.goto(BASE + "/insights"); await page.waitForTimeout(400);
const ax = await axe(page);
check("a11y (axe) /insights: không có vi phạm nghiêm trọng", ax.filter(v => ["critical", "serious"].includes(v.impact)).length === 0, JSON.stringify(ax.map(v => `${v.id}:${v.n}`)));
if (ax.length) fs.writeFileSync(OUT + "axe-insights.json", JSON.stringify(ax, null, 1));

fs.writeFileSync(OUT + "console-guest.txt", sink.join("\n"));
check("guest: không có lỗi console/HTTP/CSP", sink.length === 0, sink.slice(0, 4).join(" | "));
await browser.close();
fs.writeFileSync(OUT + "part1.json", JSON.stringify(results, null, 1));
console.log(`\n${results.filter(r => r.ok).length}/${results.length} pass`);
