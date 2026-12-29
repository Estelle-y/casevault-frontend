/*
 * CaseVault CW2 — deployed API endpoints (configured 2026-12-29).
 * 5 Logic App (Consumption) Workflow URLs + 1 Azure Function (generate_sas) URL.
 * app.js appends &id=<fileId> to the single-item Logic App URLs and replaces
 * {id} in sasBaseUrl with the real document id.
 */
window.CASEVAULT_CONFIG = {
  // The case this demo is looking at (sent as ?caseId= on the list call)
  caseId: "2026-0143",
  userName: "Linhan Wang",

  // Create (IUPS) — POST, multipart/form-data
  createUrl:  "https://prod-02.germanywestcentral.logic.azure.com:443/workflows/edd313d15d2741158e0dc43d1493df1f/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=laGI5KDNVokH2cOJ0oY3aW8C482PFwOHnflBkdGdJlY",

  // Retrieve-all (RAI) — GET, app.js appends &caseId=2026-0143
  listUrl:    "https://prod-18.germanywestcentral.logic.azure.com:443/workflows/187471cd333e4220b2ceacb292470fb6/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=UQjXzqgEd3dzljyIKW6EWOmKbV64VBWt9pGHAuLyG_o",

  // Retrieve-individual (RIPS) — GET, app.js appends &id=<fileId>
  getOneUrl:  "https://prod-04.germanywestcentral.logic.azure.com:443/workflows/4a56791645524da0ba8d5bb080589324/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=NIbEPL7p_cj_BxOHFYKXsITuVIQoeF5P70me-ADh_HM",

  // Update (UIPS) — PUT, app.js appends &id=<fileId>
  updateUrl:  "https://prod-09.germanywestcentral.logic.azure.com:443/workflows/a26f89f6af6f4531a7d3714ffad83091/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=_QscguIfNiQabTvA17-9UZxJdaALGoDadpjaAcl4fnE",

  // Delete (DIPS) — DELETE, app.js appends &id=<fileId>
  deleteUrl:  "https://prod-23.germanywestcentral.logic.azure.com:443/workflows/68cebde97aaf48dbba72bfb802ab0221/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=wQzfvMHDD9mDSCn5MlyZg0mYp8cksJNIDCPBdlCaJtQ",

  // Function: 30-minute SAS link per file — app.js replaces {id} with the real file id
  sasBaseUrl: "https://casevault-func-9317-fkcpdabwaef2fyfv.germanywestcentral-01.azurewebsites.net/api/sas/{id}?code=p0QxGu5Fym-sFH0P8e7MsrqZF5xH4msO7OZ_DyYJoOM_AzFuDyImyQ=="
};
