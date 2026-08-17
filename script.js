// ===== Configuration =====
// Subform field API name that holds the address list on Contact
var SUBFORM_API_NAME = "Meeting_Address";

// Field-name mapping: subform field -> where its value comes from.
// Confirmed against the real Meeting_Address subform fields in Setup > Fields.
var FIELD_MAP = {
  street: "Street_Address",
  city: "City_District",
  state: "State_Province",
  postal: "Postal_Code",
  country: "Country"
};

// Target fields on the Contact record to update with the chosen address
var TARGET_FIELDS = {
  street: "Meeting_Street_Address",
  city: "Meeting_City",
  state: "Meeting_State",
  postal: "Meeting_Postal_Code",
  country: "Meeting_Country"
};

var contactId = null;
var addresses = [];
var selectedIndex = null;
var contactRecord = null;

function setStatus(text) {
  document.getElementById("status").textContent = text;
}

function formatAddress(addr) {
  var parts = [
    addr[FIELD_MAP.street],
    addr[FIELD_MAP.city],
    addr[FIELD_MAP.state],
    addr[FIELD_MAP.postal],
    addr[FIELD_MAP.country]
  ].filter(function (v) {
    return v && String(v).trim().length > 0;
  });
  return parts.join(", ") || "(Empty address)";
}

function renderAddresses() {
  var container = document.getElementById("address-list");
  container.innerHTML = "";

  if (!addresses.length) {
    setStatus("No addresses found on this contact.");
    return;
  }

  setStatus("Found " + addresses.length + " address(es). Choose one:");

  addresses.forEach(function (addr, idx) {
    var label = document.createElement("label");
    label.className = "address-option";

    var radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "meeting_address";
    radio.value = idx;
    radio.addEventListener("change", function () {
      selectedIndex = idx;
      document.getElementById("select-btn").disabled = false;
    });

    var text = document.createElement("span");
    text.textContent = formatAddress(addr);

    label.appendChild(radio);
    label.appendChild(text);
    container.appendChild(label);
  });
}

function fetchContactAddresses() {
  console.log("contactId used by widget:", contactId);

  ZOHO.CRM.API.getRecord({ Entity: "Contacts", RecordID: contactId })
    .then(function (response) {
      if (!response || !response.data || !response.data.length) {
        setStatus("Could not load contact record.");
        return;
      }
      var record = response.data[0];

      contactRecord = record;

      console.log("Full contact record from CRM:", record);
      console.log("Contact First Name:", record.First_Name);
      console.log("Contact Last Name:", record.Last_Name);
      console.log("Contact Email:", record.Email);
      console.log("Contact Phone:", record.Phone);
      console.log("Value of record['" + SUBFORM_API_NAME + "']:", record[SUBFORM_API_NAME]);

      addresses = record[SUBFORM_API_NAME] || [];

      renderAddresses();
    })
    .catch(function (err) {
      console.error(err);
      setStatus("Error loading addresses. See console for details.");
    });
}

function updateContactWithSelectedAddress() {
  if (selectedIndex === null) return;

  var addr = addresses[selectedIndex];

  var street = addr[FIELD_MAP.street] || "";
  var city = addr[FIELD_MAP.city] || "";
  var state = addr[FIELD_MAP.state] || "";
  var postal = addr[FIELD_MAP.postal] || "";
  var country = addr[FIELD_MAP.country] || "";

  var updatePayload = {
    id: contactId
  };

  updatePayload[TARGET_FIELDS.street] = street;
  updatePayload[TARGET_FIELDS.city] = city;
  updatePayload[TARGET_FIELDS.state] = state;
  updatePayload[TARGET_FIELDS.postal] = postal;
  updatePayload[TARGET_FIELDS.country] = country;

  document.getElementById("select-btn").disabled = true;
  document.getElementById("select-btn").textContent = "Saving...";

  ZOHO.CRM.API.updateRecord({
    Entity: "Contacts",
    APIData: updatePayload,
    Trigger: ["workflow"]
  })
    .then(function (response) {

      console.log("Contact updated successfully:", response);

      // ==========================================
      // Build Zoho Bookings URL
      // ==========================================

      var firstName = contactRecord.First_Name || "";
      var lastName = contactRecord.Last_Name || "";
      var email = contactRecord.Email || "";
      var phone = contactRecord.Phone || "";

      var fullName = (firstName + " " + lastName).trim();

      var bookingsBase =
          "https://melchizedekzhc.zohobookings.com.au/samartha/#/samartha";

      var meetingAddress = [
        street,
        city,
        state,
        postal,
        country
      ].filter(function (v) {
        return v && String(v).trim().length > 0;
      }).join(", ");

      var bookingsUrl =
        "https://melchizedekzhc.zohobookings.com.au/samartha/#/samartha" +
        "?Name=" + encodeURIComponent(fullName) +
        "&Email=" + encodeURIComponent(email) +
        "&Contact%20Number=" + encodeURIComponent(phone) +
        "&Meeting%20Address=" + encodeURIComponent(meetingAddress);

      console.log("Meeting Address:", meetingAddress);
      console.log("Bookings URL:", bookingsUrl);

      // Open Zoho Bookings
      window.open(bookingsUrl, "_blank");

      // Close CRM popup after opening Bookings
      setTimeout(function () {
        ZOHO.CRM.UI.Popup.closeReload();
      }, 500);

    })
    .catch(function (err) {

      console.error("Failed to update contact:", err);

      alert(
        "Failed to update the contact with the selected address. " +
        "Please check the browser console for details."
      );

      document.getElementById("select-btn").disabled = false;
      document.getElementById("select-btn").textContent = "Select";
    });
}

document.getElementById("select-btn").addEventListener("click", updateContactWithSelectedAddress);
document.getElementById("cancel-btn").addEventListener("click", function () {
  ZOHO.CRM.UI.Popup.close();
});

ZOHO.embeddedApp.on("PageLoad", function (data) {
  var rawId = data && data.EntityId;
  contactId = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!contactId) {
    setStatus("No contact context found. Open this widget from a Contact record.");
    return;
  }
  fetchContactAddresses();
});

ZOHO.embeddedApp.init();
