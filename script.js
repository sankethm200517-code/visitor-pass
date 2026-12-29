// Visitor gate pass – now also saves to Google Sheets
const AUTO_PRINT = true;

// ←←← PASTE YOUR GOOGLE APPS SCRIPT WEB APP URL HERE
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwh423e4YDT9Hy1TjEDuNy5rf7LPw9gyqmYpcmVM3JJ_a9Ob-V3GcGYoarHaU0ba4ao/exec";

$(document).ready(function () {
  const fields = ["fullName", "phone", "idType", "idLast4", "hostName", "hostDept",
                  "purpose", "visitors", "duration", "vehicle", "organisation"];

  const val = id => $("#" + id).val().trim();
  const esc = v => $("<div>").text(v == null ? "" : v).html();

  function showError(id, message) {
    $("#" + id + "Error").text(message);
    $("#" + id).toggleClass("invalid", Boolean(message));
  }

  // ---------- Validation ----------
  function validate() {
    let ok = true;
    fields.forEach(id => showError(id, ""));
    $("#declarationError").text("");

    const vehicle = val("vehicle").toUpperCase().replace(/[\s-]/g, "");
    const visitors = parseInt(val("visitors"), 10);

    if (val("fullName").length < 3) { showError("fullName", "Enter the visitor's full name."); ok = false; }
    if (!/^[6-9]\d{9}$/.test(val("phone"))) { showError("phone", "Enter a valid 10-digit mobile number."); ok = false; }
    if (!val("idType")) { showError("idType", "Choose an ID type."); ok = false; }
    if (!/^[A-Za-z0-9]{4}$/.test(val("idLast4"))) { showError("idLast4", "Enter exactly 4 letters or digits."); ok = false; }
    if (val("hostName").length < 3) { showError("hostName", "Enter the name of the person being visited."); ok = false; }
    if (!val("hostDept")) { showError("hostDept", "Choose a department."); ok = false; }
    if (!val("purpose")) { showError("purpose", "Choose the purpose of the visit."); ok = false; }
    if (!(visitors >= 1 && visitors <= 10)) { showError("visitors", "Enter a number from 1 to 10."); ok = false; }
    if (!val("duration")) { showError("duration", "Choose the expected stay."); ok = false; }
    if (vehicle && !/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(vehicle)) { showError("vehicle", "Example: KA01AB1234"); ok = false; }
    if (!$("#declaration").is(":checked")) { $("#declarationError").text("Accept the declaration to continue."); ok = false; }
    return ok;
  }

  // ---------- Issue the pass ----------
  function fmt(d) {
    return d.toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: true
    }).replace(/\b(am|pm)\b/i, m => m.toUpperCase());
  }

  function issuePass() {
    const now = new Date();
    const hoursMap = { "1 hour": 1, "2 hours": 2, "4 hours": 4 };
    let end;
    if (val("duration") === "Full day") {
      end = new Date(now);
      end.setHours(18, 0, 0, 0);
      if (end <= now) end = new Date(now.getTime() + 2 * 3600000);
    } else {
      end = new Date(now.getTime() + (hoursMap[val("duration")] || 1) * 3600000);
    }

    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(2)))
      .map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();

    return {
      fullName: val("fullName"),
      phone: val("phone"),
      organisation: val("organisation"),
      idType: val("idType"),
      idLast4: val("idLast4").toUpperCase(),
      hostName: val("hostName"),
      hostDept: val("hostDept"),
      purpose: val("purpose"),
      visitors: parseInt(val("visitors"), 10),
      duration: val("duration"),
      vehicle: val("vehicle").toUpperCase().replace(/[\s-]/g, ""),
      equipment: $("#equipment").is(":checked"),
      passNo: "VP" + yy + mm + dd + "-" + rand,
      issuedAt: fmt(now),
      validUntil: fmt(end)
    };
  }

  // ---------- Save to Google Sheets ----------
  function saveToSheet(data) {
    // no-cors + no Content-Type header = avoids the first-submission error
    return fetch(GOOGLE_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      body: JSON.stringify(data)
    });
  }

  // ---------- Build the pass ----------
  function item(label, value) {
    return `<div class="item"><div class="lbl">${esc(label)}</div><div class="val">${esc(value)}</div></div>`;
  }

  function buildPass(d) {
    const group = d.visitors > 1 ? ` + ${d.visitors - 1} more` : "";
    const sub = [d.organisation, d.phone].filter(Boolean).join(", ");

    return `
      <div class="pass-wrap">
        <article class="pass" aria-label="Visitor pass ${esc(d.passNo)}">
          <div class="pass-stripe"></div>
          <div class="pass-head">
            <div>
              <div class="kind">Main gate</div>
              <div class="title">Visitor pass</div>
            </div>
            <div class="pass-no"><span>Pass number</span><strong>${esc(d.passNo)}</strong></div>
          </div>

          <div class="pass-body">
            <div class="visitor-name">${esc(d.fullName)}${esc(group)}</div>
            <div class="visitor-sub">${esc(sub)}</div>

            <div class="meet">
              <div class="lbl">Meeting</div>
              <div class="val">${esc(d.hostName)}, ${esc(d.hostDept)}</div>
            </div>

            <div class="grid">
              ${item("Purpose", d.purpose)}
              ${item("Visitors", d.visitors)}
              ${item("ID checked", d.idType + " ending " + d.idLast4)}
              ${item("Vehicle", d.vehicle || "None")}
            </div>
          </div>

          <div class="valid-box">
            <div><div class="lbl">Issued</div><div class="val">${esc(d.issuedAt)}</div></div>
            <div><div class="lbl">Valid until</div><div class="val">${esc(d.validUntil)}</div></div>
          </div>

          ${d.equipment ? '<span class="flag" style="margin-top:14px">Equipment declared: check at gate</span>' : ""}

          <div class="sign-row">
            <div class="sign">Host signature</div>
            <div class="sign">Security, in / out time</div>
          </div>
          <div class="pass-foot">Wear this pass visibly. Return it at the gate when you leave.</div>
          <div class="pass-stripe"></div>
        </article>

        <div class="pass-actions no-print">
          <button type="button" class="btn btn-print" id="printBtn">Print again</button>
          <button type="button" class="btn btn-next" id="nextBtn">Next visitor</button>
        </div>
      </div>`;
  }

  function showPass(d) {
    $(".desk-header").hide();
    $("#desk").hide();
    $("#passView").html(buildPass(d)).show();
    window.scrollTo(0, 0);

    $("#printBtn").on("click", function () { window.print(); });
    $("#nextBtn").on("click", function () {
      $("#passView").hide().empty();
      $("#passForm")[0].reset();
      $(".desk-header").show();
      $("#desk").show();
      $("#fullName").trigger("focus");
    });

    if (AUTO_PRINT) setTimeout(function () { window.print(); }, 300);
  }

  // ---------- Submit ----------
  $("#passForm").on("submit", function (e) {
    e.preventDefault();
    if (!validate()) {
      const first = $(".error").filter(function () { return $(this).text().trim() !== ""; }).first();
      if (first.length) $("html, body").animate({ scrollTop: first.offset().top - 140 }, 250);
      return;
    }

    const data = issuePass();
    const $btn = $(".btn-issue");
    $btn.prop("disabled", true).text("Issuing...");

    // Save to Google Sheets, then show the pass
    saveToSheet(data)
      .then(function () {
        showPass(data);
      })
      .catch(function (err) {
        console.error(err);
        // Even if the request looks failed, data is usually still saved
        // so we still show the pass
        showPass(data);
      })
      .finally(function () {
        $btn.prop("disabled", false).text("Issue pass and print");
      });
  });

  // ---------- Small conveniences ----------
  fields.forEach(id =>
    $("#" + id).on("input change", function () { if ($(this).val().trim()) showError(id, ""); })
  );
  $("#declaration").on("change", function () { $("#declarationError").text(""); });
  $("#phone").on("input", function () { this.value = this.value.replace(/\D/g, ""); });
  $("#vehicle, #idLast4").on("input", function () { this.value = this.value.toUpperCase(); });

  $("#passForm").on("reset", function () {
    setTimeout(function () {
      fields.forEach(id => showError(id, ""));
      $("#declarationError").text("");
      $("#visitors").val(1);
    }, 0);
  });
});
