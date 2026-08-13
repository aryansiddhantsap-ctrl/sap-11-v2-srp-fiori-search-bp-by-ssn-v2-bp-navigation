https://port8080-workspaces-ws-nxcno.us10.applicationstudio.cloud.sap/index.html#/?BusinessPartner=3000002969

# Search Business Partner by SSN — Custom Changes

This app was scaffolded with `@sap/generator-fiori:basic`. Everything below is what was
**added/changed on top of the generator's default output**, file by file, and why.

---

## `webapp/manifest.json`

**Added:**
- `sap.app.dataSources.API_BUSINESS_PARTNER` — declares the SAP `API_BUSINESS_PARTNER`
  OData V2 service (`/sap/opu/odata/sap/API_BUSINESS_PARTNER/`) as the app's data source.
- `sap.ui5.models.bp` — a named OData model (`"bp"`) bound to that data source, with
  `defaultCountMode: Request` and `useBatch: false`.

**Why:** the generator only ships the `i18n` model by default. The `"bp"` model is what
the controller queries (`getOwnerComponent().getModel("bp")`) to read Business Partner
and Identification data — without it, no backend call is possible.

---

## `webapp/Component.js`

**Added:**
```js
this.setModel(models.createResultsModel(), "results");
```

**Why:** registers a client-side (front-end only) JSON model named `"results"` that holds
UI state: the SSN search text, the busy flag, the result rows, and the "no data" message.
This is separate from the `"bp"` OData model — `"results"` never talks to the backend, it
just drives the view's bindings (search field value, table rows, busy indicator).

---

## `webapp/model/models.js`

**Added:**
- `createResultsModel()` — returns the `JSONModel` described above, with its initial
  shape: `{ busy, ssn, rows, resultCount, noDataText }`.

**Why:** the generator's default `models.js` only provides `createDeviceModel()`. This
new factory function is what `Component.js` calls to build the `"results"` model.

---

## `webapp/view/View1.view.xml`

**Added:**
- A `Table` with a `headerToolbar` containing a `Title` ("Search by SSN") and a
  `SearchField` bound to `{results>/ssn}`.
- Four columns: **Identification Number (SSN)**, **Identification Type**, **Name**,
  **Business Partner ID** — bound to `{results>rows}`.
- Stable `id`s on every control (`Title`, `ToolbarSpacer`, `Column`s, cell controls),
  required because `flexEnabled: true` in `manifest.json` rejects controls with empty IDs.

**Why:** this is the actual search UI — a single compact search box instead of a
multi-field form, with results rendered one row per SSN match.

---

## `webapp/controller/View1.controller.js`

**Added (all custom — the generator ships an empty controller):**
- `onInit()` — grabs the `"results"` model reference for use throughout the controller.
- `_read(sPath, mParameters)` — wraps `ODataModel#read()` in a `Promise`, so multiple
  reads can be coordinated with `Promise.all`.
- `_getBusinessPartnerName(sBusinessPartner)` — looks up a single BP's `FirstName`/
  `LastName` (falling back to `BusinessPartnerFullName`) via `A_BusinessPartner`.
- `SSN_ID_TYPE = "IBS001"` — hardcodes the identification type used for every search, so
  the UI never needs a type picker.
- `onSearch()` — the core flow:
  1. Reads the SSN from the `"results"` model.
  2. Queries `A_BuPaIdentification` filtered on `BPIdentificationNumber` + `BPIdentificationType eq 'IBS001'`.
  3. For every match, resolves the owning Business Partner's name in parallel.
  4. Flattens everything into one row per match: `{ ssn, idType, bpId, name }`.
- `onSearchFieldLiveChange()` — clears the results when the search field is emptied
  (e.g. via its built-in clear icon).
- `onRowPress()` — shows a quick summary toast when a result row is tapped.

**Why:** this is the entire business logic of the app — the generator provides none of
it. It bridges the two backend entity sets (`A_BuPaIdentification` → `A_BusinessPartner`)
into the single flattened view the UI needs.

---

## `ui5.yaml`

**Added:**
- `server.customMiddleware` → `fiori-tools-proxy` with a `backend` entry:
  ```yaml
  backend:
    - path: /sap/opu/odata/sap/API_BUSINESS_PARTNER
      url: https://fioris4-dev.srp.gov:44380
  ```
- `ignoreCertError` (when the backend uses a self-signed/internal certificate).

**Why:** during local development (`npm start` / `fiori run`), the browser calls the
local dev server, not the real ABAP system. This proxy config forwards any request under
`/sap/opu/odata/sap/API_BUSINESS_PARTNER` straight to the real backend, avoiding CORS
issues and letting Basic Auth challenges pass through to the terminal.

> `destination: ...` was deliberately **not** used here — that only resolves inside SAP
> Business Application Studio or Cloud Foundry with a bound destination service. For a
> direct on-prem/dev backend, `url` alone is correct.

---

## Not part of this custom work (BTP-only, not currently used)

- `webapp/xs-app.json` — App Router routing config, only relevant if this app is later
  deployed as an HTML5 app behind an SAP BTP App Router (Cloud Foundry). Not needed for
  direct deployment to an ABAP front-end server's Fiori Launchpad.

---

## Quick mental model

```
SearchField (View1.view.xml)
      │  bound to results>/ssn
      ▼
onSearch() (View1.controller.js)
      │  1) filter A_BuPaIdentification by SSN + IBS001
      │  2) for each hit → look up A_BusinessPartner name
      ▼
results>/rows  →  Table (View1.view.xml)
      one row per SSN match: SSN | Type | Name | BP ID
```