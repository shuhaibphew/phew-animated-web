// Run against a production build with BASE_URL and, optionally, CHROME_PATH.
const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const url = process.env.BASE_URL || "http://127.0.0.1:3107";
const browserOptions = {
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" }),
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function walkthrough(browser, mobile) {
  const ctx = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 940, height: 620 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage(),
    cdp = await ctx.newCDPSession(page);
  const label = mobile ? "mobile" : "desktop",
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /shader|VALIDATE_STATUS/i.test(message.text())
    )
      errors.push(message.text().slice(0, 600));
  });

  const ok = (msg) => console.log(label + " PASS " + msg);
  const state = () =>
    page
      .locator("canvas[data-visit]")
      .evaluate((el) => JSON.parse(el.dataset.visit));
  const wait = async (fn) => {
    const start = Date.now();
    while (Date.now() - start < 55000) {
      const s = await state();
      if (fn(s)) return s;
      await sleep(30);
    }
    throw Error("Route timeout " + JSON.stringify(await state()));
  };
  const touch = (type, x, y) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
    });
  const joystick = page.getByRole("group", { name: "Movement joystick" });
  async function hold(direction) {
    if (!mobile) {
      await page.keyboard.down(direction);
      return;
    }
    const r = await joystick.boundingBox();
    assert(r);
    const x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await touch("touchStart", x, y);
    const dx = direction === "d" ? 1 : direction === "a" ? -1 : 0,
      dy = direction === "s" ? 1 : direction === "w" ? -1 : 0;
    await touch("touchMove", x + dx * 34, y + dy * 34);
  }
  async function release(d) {
    if (mobile) await touch("touchEnd");
    else await page.keyboard.up(d);
  }
  async function move(d, predicate) {
    await hold(d);
    try {
      await wait(predicate);
    } finally {
      await release(d);
    }
    await sleep(180);
  }
  async function interact(label) {
    if (mobile) await page.getByRole("button", { name: new RegExp(label) }).tap();
    else await page.keyboard.press("e");
  }
  async function trySeat(label) {
    const approach = await wait((s) => s.action === label);
    await interact(label);
    await wait((s) => s.seated === 1 && s.action === "Stand up");
    await hold("w");
    await sleep(300);
    await release("w");
    assert(Math.abs((await state()).z - approach.z) < 0.04);
    await interact("Stand up");
    await wait((s) => s.seated === 0 && s.action === label);
    ok(label + " and stand back up in the same aisle");
  }
  async function changeView(firstPerson) {
    const button = page.getByRole("button", {
      name: firstPerson ? "First person" : "Third person",
      exact: true,
    });
    if (mobile) await button.tap();
    else await page.keyboard.press("v");
    const current = await wait((s) => s.firstPerson === firstPerson);
    if (firstPerson) {
      assert(!current.avatarVisible);
      assert(
        Math.hypot(
          current.camera[0] - current.x,
          current.camera[2] - current.z,
        ) < 0.001,
      );
      assert(Math.abs(current.camera[1] - 1.6) < 0.001);
    }
    return current;
  }
  async function look(dx) {
    const x = mobile ? 230 : 430,
      y = mobile ? 310 : 230;
    if (mobile) {
      await touch("touchStart", x, y);
      await touch("touchMove", x + dx, y);
      await touch("touchEnd");
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y, { steps: 3 });
      await page.mouse.up();
    }
    await sleep(250);
  }
  try {
    await page.goto(url + "/?inspect");
    const initialClips = await page.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes("/media/previews/")).length,
    );
    assert.equal(initialClips, 0);
    const film = page.getByRole("dialog", { name: "Courtyard film" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Courtyard cinematic" }).click();
    await film.waitFor();
    assert.equal(await film.locator("video").count(), 0);
    await film.getByRole("button", { name: "Play film" }).click();
    await film.getByRole("button", { name: "Pause film" }).click();
    assert(await film.locator("video").evaluate((v) => v.paused));
    await page.keyboard.press("Escape");
    await film.waitFor({ state: "detached" });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    ok("Exterior film plays on request from the entrance with reduced motion enabled");
    assert.equal(await page.getByRole("heading", { name: "Studio spaces" }).count(), 0);
    await page.getByRole("link", { name: "Selected work" }).click();
    const campaign = page.getByRole("region", { name: "MEXICAN CHOICE", exact: true });
    await campaign.getByRole("button", { name: "Pause story" }).click();
    await campaign.getByRole("button", { name: "Next artwork" }).click();
    await campaign.getByRole("img", { name: "MEXICAN CHOICE — The tomato wordmark" }).waitFor();
    await campaign.getByRole("button", { name: "Previous artwork" }).click();
    await campaign.getByRole("img", { name: "MEXICAN CHOICE — The sauce pack" }).waitFor();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await campaign.getByRole("link", { name: /Next brand/ }).click();
    const second = page.getByRole("region", { name: "THE CISO FACTORY", exact: true });
    await second.getByRole("button", { name: "Next artwork" }).click();
    await second.getByRole("img", { name: "THE CISO FACTORY — The colour system" }).waitFor();
    assert.equal(await second.getByRole("button", { name: "Pause story" }).count(), 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    ok("Brand banners support manual artwork navigation, chapter links and reduced motion");
    await page
      .getByRole("button", { name: "Discuss your project", exact: true })
      .click();
    await page.getByLabel("Your name").fill("Test Visitor");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Photo tour", exact: true }).click();
    const dialog = page.getByRole("dialog");
    for (let i = 0; i < 8; i++) {
      const im = dialog.locator(".photo-frame img");
      await im.evaluate((i) => i.decode());
      await page.getByRole("button", { name: "Next photo" }).click();
    }
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("canvas").count(), 0);
    ok("Poster, all eight photos and initial enquiry available before WebGL");
    await page.getByRole("button", { name: "Enter the office" }).click();
    await page.waitForSelector("canvas[data-visit]", { timeout: 60000 });
    await wait((s) => s.area === "Entrance hall");
    const opening = await state();
    const lens = page.getByRole("button", { name: "Wide angle", exact: true });
    assert.equal(await lens.getAttribute("aria-pressed"), "true");
    const wide = await wait((s) => s.fov >= (mobile ? 87 : 66.9));
    await lens.click();
    const standard = await wait((s) => s.fov < wide.fov - 10);
    assert(Math.hypot(standard.x - wide.x, standard.z - wide.z) < 0.001);
    await lens.click();
    await wait((s) => s.fov >= wide.fov - 0.1);
    ok("Wide and standard lenses change the field of view in place");
    const eyes = await changeView(true);
    assert(Math.hypot(eyes.x - opening.x, eyes.z - opening.z) < 0.001);
    assert.equal(eyes.yaw, opening.yaw);
    await look(60);
    const rotated = await wait((s) => s.yaw > opening.yaw + 0.25);
    await look(-rotated.yaw / 0.005);
    await wait((s) => Math.abs(s.yaw) < 0.025);
    const follow = await changeView(false);
    assert(follow.avatarVisible);
    ok(
      "First-person look and return to the follow camera at the same position",
    );
    await move("a", (s) => s.x < 0.1);
    await move("s", (s) => s.z > 5.62);
    await hold("s");
    await sleep(400);
    await release("s");
    const wall = await state();
    assert(wall.z < 5.89 && wall.camera[2] < 6.07 && wall.dist < 0.49);
    ok("Curved wall stops the visitor and clips the camera boom");
    await move("w", (s) => s.z < 0.39);
    await hold("w");
    await sleep(450);
    await release("w");
    let s = await state();
    assert(s.z > 0.3 && s.z < 0.41);
    assert.equal(s.action, "Enter studio");
    const tight = s.dist;
    ok("Closed glass door blocks visitor and shows prompt");
    await changeView(true);
    if (mobile) await page.getByRole("button", { name: /Enter studio/ }).tap();
    else await page.keyboard.press("e");
    await wait((s) => s.doorReach > 0.2);
    await wait((s) => s.door > 1.4);
    await move("w", (s) => s.z < -1.58);
    s = await state();
    assert(s.firstPerson && s.dist === 0);
    // Step clear of the jamb after using its right-hand handle.
    await move("a", (s) => s.x < 0.04);
    await changeView(false);
    await wait((s) => s.dist > tight + 0.6);
    assert(s.area === "Wooden passage");
    ok("Working hinge, traversable threshold, camera retracts then expands");
    await move("d", (s) => s.x > 2.35);
    assert.equal((await state()).area, "Lounge");
    await trySeat("Sit on sofa");
    await hold("w");
    await wait((s) => s.z < -2.45);
    await sleep(380);
    await release("w");
    assert((await state()).z > -2.56);
    ok(
      "Entered the sofa nook from the passage and stopped at its frosted partition",
    );
    await move("d", (s) => s.x > 3.72);
    await move("w", (s) => s.z < -3.40);
    assert.equal((await state()).area, "Lounge-side office");
    await move("s", (s) => s.z > -2.30);
    assert.equal((await state()).area, "Lounge");
    ok("Entered and left the second glass office through the lounge doorway");
    await move("a", (s) => s.x < 0.15);
    await move("w", (s) => s.z < -3.05);
    await move("a", (s) => s.x < -1.35);
    await hold("a");
    await sleep(550);
    await release("a");
    s = await state();
    assert.equal(s.area, "Shared workspace");
    assert(s.x > -2.24 && s.x < -1.46);
    ok("The front bench and chairs block movement from the aisle");
    await trySeat("Sit on chair");
    await move("d", (s) => s.x > -0.1);
    await move("w", (s) => s.z < -3.71);
    await hold("d");
    await wait((s) => s.x > 0.60);
    await sleep(400);
    await release("d");
    s = await state();
    assert(s.x < 0.65 && s.action === "Open office door");
    if (mobile) await page.getByRole("button", { name: /Open office door/ }).tap();
    else await page.keyboard.press("e");
    await move("d", (s) => s.x > 1.70);
    assert.equal((await state()).area, "Aisle office");
    await hold("d");
    await wait((s) => s.x > 2.84);
    await sleep(350);
    await release("d");
    assert((await state()).x < 2.90);
    await move("a", (s) => s.x < 0.26);
    ok("Opened the aisle office, stopped at the shared glass divider and returned to the passage");
    await move("w", (s) => s.z < -7.0);
    assert.equal((await state()).area, "Shared workspace");
    await move("d", (s) => s.x > 0.95);
    await move("w", (s) => s.z < -8.35);
    await move("w", (s) => s.action === "Open curtains");
    await interact("Open curtains");
    const atCord = await wait((s) => s.curtainPull > 0.15 && s.curtainOpening === 0);
    await wait((s) => s.curtainOpening > 0 && s.curtainOpening < 1);
    const cinematic = page.getByRole("dialog", { name: "Courtyard cinematic" });
    await cinematic.waitFor();
    const outside = await wait((s) => s.courtyardShot && s.camera[2] < -16.2);
    assert(Math.abs(outside.z - atCord.z) < 0.03);
    await cinematic.getByRole("button", { name: "Pause", exact: true }).click();
    const pausedShot = await state();
    await sleep(250);
    assert.deepEqual((await state()).camera, pausedShot.camera);
    if (mobile) await cinematic.getByRole("button", { name: "Back to studio" }).tap();
    else await cinematic.getByRole("button", { name: "Resume" }).click();
    await cinematic.waitFor({ state: "detached", timeout: 30000 });
    await wait((s) => s.curtainOpening === 1 && s.action === "Close curtains");
    await interact("Close curtains");
    const closed = await wait((s) => s.curtainOpening === 0 && s.action === "Open curtains");
    assert(Math.hypot(closed.x - atCord.x, closed.z - atCord.z) < 0.03);
    ok("The camera passes through the window, pauses outside and returns to the visitor");
    await move("s", (s) => s.z > -8.36);
    await interact("Open meeting room door");
    await wait((s) => s.meetingDoor === 1 && s.action === "Close meeting room door");
    await move("s", (s) => s.z > -8.45);
    await move("d", (s) => s.x > 2.36);
    await interact("Close meeting room door");
    await wait((s) => s.meetingDoor === 0 && s.action === "Open meeting room door");
    await move("w", (s) => s.z < -8.32);
    await hold("a");
    await sleep(900);
    await release("a");
    assert((await state()).x > 2.06);
    await interact("Open meeting room door");
    await wait((s) => s.meetingDoor === 1 && s.action === "Close meeting room door");
    await move("s", (s) => s.z > -8.45);
    await move("d", (s) => s.x > 3.35);
    await move("w", (s) => s.action === "Sit on chair");
    s = await state();
    assert.equal(s.area, "Meeting room");
    ok("Walked into meeting room around partition and approached table");
    await changeView(true);
    if (mobile) await page.locator("button.context").tap();
    else await page.keyboard.press("e");
    await wait((s) => s.seated === 1 && s.firstPerson);
    assert.equal(await page.locator(".tv-reel").count(), 0);
    await page.getByRole("button", { name: "Show works" }).click();
    await wait((s) => s.remoteTime > 0 && s.remoteTime < 1.45);
    await page.waitForFunction(() => document.querySelector(".tv-reel")?.currentTime > 0.2);
    const closeTv = await wait((s) => s.fov < 76);
    await lens.click();
    await wait((s) => s.seated === 1 && !s.avatarVisible && s.firstPerson && s.fov > closeTv.fov + 6);
    await lens.click();
    await wait((s) => s.seated === 1 && s.fov <= closeTv.fov + 0.1);
    await page.getByRole("button", { name: "Discuss your project", exact: true }).click();
    await dialog.waitFor();
    const at = await state();
    await page.getByLabel("Your name").fill("Office QA");
    await page.getByLabel("Email address").fill("qa@example.invalid");
    await page
      .getByLabel("Tell us about your project")
      .fill("Checking the studio contact panel.");
    await page.keyboard.type("wasdv");
    await sleep(280);
    assert(Math.abs((await state()).z - at.z) < 0.015);
    let accepted = false;
    await page.route("**/api/contacts", (r) =>
      r.fulfill({
        status: accepted ? 201 : 503,
        contentType: "application/json",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ success: accepted }),
      }),
    );
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await dialog.getByRole("alert").waitFor();
    accepted = true;
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await page.getByRole("heading", { name: "Enquiry received." }).waitFor();
    await page.getByRole("button", { name: "Back to the visit" }).click();
    assert((await state()).firstPerson);
    assert(
      Math.hypot((await state()).x - at.x, (await state()).z - at.z) < 0.03,
    );
    ok(
      "Enquiry pauses motion, preserves position, handles refusal and confirmed acceptance (mock API)",
    );
    await page.getByRole("button", { name: "Exit visit" }).click();
    await page
      .getByRole("button", { name: "Guided visit", exact: true })
      .click();
    await page.waitForSelector("canvas[data-visit]", { timeout: 60000 });
    await page.getByRole("button", { name: "Pause guided visit" }).click();
    await sleep(200);
    const paused = await changeView(true);
    await sleep(350);
    assert(Math.abs((await state()).z - paused.z) < 0.02);
    await page.getByRole("button", { name: "Resume guided visit" }).click();
    const skip = page.getByRole("button", { name: "Skip stop" });
    while (await skip.count()) {
      const before = await state();
      if (before.area === "Meeting room" && before.action === "Sit on chair") break;
      await skip.click();
      await wait((s) => s.stage > before.stage || (s.area === "Meeting room" && s.action === "Sit on chair"));
    }
    await page
      .getByText("FREE EXPLORATION", { exact: true })
      .waitFor({ state: "attached", timeout: 30000 });
    await wait((s) => s.area === "Meeting room" && s.action === "Sit on chair" && s.curtainOpening === 1);
    ok("Guided visit pauses, resumes, skips and finishes at meeting table");
    await page.getByRole("button", { name: "Exit visit" }).click();
    await page
      .getByRole("button", { name: "Guided visit", exact: true })
      .click();
    await page.getByRole("button", { name: "Exit guide" }).click();
    await page
      .getByText("FREE EXPLORATION", { exact: true })
      .waitFor({ state: "attached" });
    if (mobile) await joystick.waitFor();
    ok("Exit guide hands control to visitor");
    assert.deepEqual(errors, []);
  } finally {
    await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch(browserOptions);
  try {
    for (const mode of process.argv[2]
      ? [process.argv[2]]
      : ["desktop", "mobile"])
      await walkthrough(browser, mode === "mobile");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
