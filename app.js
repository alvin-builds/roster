const STORAGE_KEY = "duty_roster_pwa_v1";

const DEFAULT_MEMBERS = [
  "1. Chirchir", "2. Naomi", "3. Alvin", "4. Shaddy", "5. Makolo",
  "6. Abbie", "7. Peris", "8. Sandra", "9. Winnie", "10. Edwin",
  "11. Grace", "12. Mary Paul", "13. Mitchelle", "14. Dalvo",
  "15. Philgona", "16. James", "17. Shii"
];

const STATUS_ORDER = ["Pending", "Present", "Late", "Absent"];
const $ = (id) => document.getElementById(id);

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      return {
        members: Array.isArray(saved.members) && saved.members.length ? saved.members : [...DEFAULT_MEMBERS],
        attendance: saved.attendance && typeof saved.attendance === "object" ? saved.attendance : {},
        duties: Array.isArray(saved.duties) ? saved.duties : []
      };
    }
  } catch {}
  return { members: [...DEFAULT_MEMBERS], attendance: {}, duties: [] };
}

let state = loadState();
let selectedDate = todayISO();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const statusEl = $("sync-status");
  if (statusEl) statusEl.textContent = "Saved on device";
}

function populateSelects() {
  for (const id of ["duty-member", "qr-member"]) {
    const sel = $(id);
    if (!sel) continue;
    const prev = sel.value;
    sel.innerHTML = "";
    for (const m of state.members) {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      sel.appendChild(opt);
    }
    if (state.members.includes(prev)) sel.value = prev;
  }
}

document.querySelectorAll(".tab").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `tab-${btn.dataset.tab}`));
    if (btn.dataset.tab === "qr") renderQRPass();
  };
});
function renderCheckIn() {
  const grid = $("checkin-grid");
  grid.innerHTML = "";
  const dayRecord = state.attendance[selectedDate] || {};
  let presentCount = 0;

  for (const member of state.members) {
    const status = dayRecord[member] || "Pending";
    if (status === "Present" || status === "Late") presentCount++;

    const tile = document.createElement("div");
    tile.className = "member-tile";

    const name = document.createElement("strong");
    name.textContent = member;

    const pill = document.createElement("span");
    pill.className = `status-pill status-${status}`;
    pill.textContent = status;

    tile.append(name, pill);

    tile.onclick = () => {
      const nextIndex = (STATUS_ORDER.indexOf(status) + 1) % STATUS_ORDER.length;
      if (!state.attendance[selectedDate]) state.attendance[selectedDate] = {};
      state.attendance[selectedDate][member] = STATUS_ORDER[nextIndex];
      saveState();
      renderCheckIn();
    };

    grid.appendChild(tile);
  }

  $("count-present").textContent = presentCount;
}

function renderDuties() {
  $("roster-date-label").textContent = selectedDate;
  const list = $("duty-list");
  list.innerHTML = "";
  const dayDuties = state.duties.filter((d) => d.date === selectedDate);

  if (!dayDuties.length) {
    const p = document.createElement("p");
    p.style.cssText = "color:#5e6778;font-size:0.88rem;";
    p.textContent = `No duties assigned for ${selectedDate} yet.`;
    return list.appendChild(p);
  }

  for (const duty of dayDuties) {
    const item = document.createElement("div");
    item.className = "duty-item";

    const info = document.createElement("div");
    const role = document.createElement("strong");
    role.textContent = duty.role;
    const member = document.createElement("span");
    member.style.cssText = "display:block;color:#5e6778;font-size:0.82rem;";
    member.textContent = duty.member;
    info.append(role, member);

    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "Remove";
    del.onclick = () => {
      state.duties = state.duties.filter((x) => x.id !== duty.id);
      saveState();
      renderDuties();
    };

    item.append(info, del);
    list.appendChild(item);
  }
}

function renderQRPass() {
  const box = $("qrcode-box");
  const member = $("qr-member").value || state.members[0];
  box.innerHTML = "";

  const payload = JSON.stringify({
    app: "DutyRoster",
    date: selectedDate,
    member
  });

  if (typeof QRCode !== "undefined") {
    new QRCode(box, {
      text: payload,
      width: 200,
      height: 200,
      colorDark: "#0f295c",
      colorLight: "#ffffff"
    });
    $("qr-caption").textContent = `${member} · Pass for ${selectedDate}`;
  } else {
    $("qr-caption").textContent = "QR library offline — connect once to cache QR generator.";
  }
}

$("event-date").onchange = (e) => {
  if (e.target.value) {
    selectedDate = e.target.value;
    renderAll();
  }
};

$("mark-all-btn").onclick = () => {
  if (!state.attendance[selectedDate]) state.attendance[selectedDate] = {};
  for (const m of state.members) {
    state.attendance[selectedDate][m] = "Present";
  }
  saveState();
  renderCheckIn();
};

$("duty-form").onsubmit = (e) => {
  e.preventDefault();
  const role = $("duty-role").value;
  const member = $("duty-member").value;
  state.duties.push({
    id: `${selectedDate}::${role}::${Date.now()}`,
    date: selectedDate,
    role,
    member
  });
  saveState();
  renderDuties();
};

$("qr-member").onchange = renderQRPass;

function renderAll() {
  $("event-date").value = selectedDate;
  populateSelects();
  renderCheckIn();
  renderDuties();
  renderQRPass();
}

renderAll();
let html5QrScanner = null;
let isScanning = false;

$("scan-toggle-btn").onclick = async () => {
  if (typeof Html5Qrcode === "undefined") {
    $("scan-result").style.color = "#b91c1c";
    $("scan-result").textContent = "Scanner library not loaded. Check internet connection.";
    return;
  }

  if (isScanning && html5QrScanner) {
    await html5QrScanner.stop();
    isScanning = false;
    $("scan-toggle-btn").textContent = "Start Camera Scanner";
    return;
  }

  html5QrScanner = new Html5Qrcode("qr-reader");
  try {
    await html5QrScanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        try {
          const data = JSON.parse(decodedText);
          if (data.app === "DutyRoster" && data.member) {
            const targetDate = data.date || selectedDate;
            if (!state.attendance[targetDate]) state.attendance[targetDate] = {};
            state.attendance[targetDate][data.member] = "Present";
            saveState();
            renderCheckIn();
            $("scan-result").style.color = "#15803d";
            $("scan-result").textContent = `Checked in: ${data.member} (${targetDate})`;
          }
        } catch {
          $("scan-result").style.color = "#b45309";
          $("scan-result").textContent = `Scanned: ${decodedText}`;
        }
      },
      () => {}
    );
    isScanning = true;
    $("scan-toggle-btn").textContent = "Stop Camera Scanner";
  } catch (err) {
    $("scan-result").style.color = "#b91c1c";
    $("scan-result").textContent = `Camera error: ${err}`;
  }
};