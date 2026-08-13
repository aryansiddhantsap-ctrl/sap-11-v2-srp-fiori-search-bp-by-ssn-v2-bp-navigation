// sap.ui.define([
//     "sap/ui/core/mvc/Controller"
// ], (Controller) => {
//     "use strict";

//     return Controller.extend("searchbyssn.controller.View1", {
//         onInit() {
//         }
//     });
// });

sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, Filter, FilterOperator, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("searchbyssn.controller.View1", {

        onInit: function () {
            // "results" model is created and set on the Component in Component.js,
            // it is inherited by every view of the component automatically.
            this._oResultsModel = this.getOwnerComponent().getModel("results");
        },

        /**
         * Wraps ODataModel#read in a Promise so multiple lookups can be
         * coordinated with Promise.all.
         */
        _read: function (sPath, mParameters) {
            var oModel = this.getOwnerComponent().getModel("bp");
            return new Promise(function (resolve, reject) {
                oModel.read(sPath, Object.assign({}, mParameters, {
                    success: function (oData) {
                        resolve(oData);
                    },
                    error: function (oError) {
                        reject(oError);
                    }
                }));
            });
        },

        /**
         * Reads the display name for a single Business Partner.
         * Falls back gracefully if first/last name are not maintained.
         */
        _getBusinessPartnerName: function (sBusinessPartner) {
            return this._read("/A_BusinessPartner", {
                filters: [new Filter("BusinessPartner", FilterOperator.EQ, sBusinessPartner)],
                urlParameters: {
                    "$select": "BusinessPartner,FirstName,LastName,BusinessPartnerFullName"
                }
            }).then(function (oData) {
                var aResults = (oData && oData.results) || [];
                if (aResults.length === 0) {
                    return "(Business Partner not found)";
                }
                var oBp = aResults[0];
                var sFirst = (oBp.FirstName || "").trim();
                var sLast = (oBp.LastName || "").trim();
                var sName = (sFirst + " " + sLast).trim();
                return sName || oBp.BusinessPartnerFullName || "(No name maintained)";
            }).catch(function () {
                return "(Error reading name)";
            });
        },

        // Search is always scoped to the Social Security Number identification type.
        SSN_ID_TYPE: "IBS001",

        onSearch: function () {
            var oModel = this._oResultsModel;
            var sSsn = (oModel.getProperty("/ssn") || "").trim();

            if (!sSsn) {
                MessageToast.show("Please enter an SSN to search.");
                return;
            }

            oModel.setProperty("/busy", true);
            oModel.setProperty("/rows", []);
            oModel.setProperty("/resultCount", 0);

            var oCombinedFilter = new Filter({
                filters: [
                    new Filter("BPIdentificationNumber", FilterOperator.EQ, sSsn),
                    new Filter("BPIdentificationType", FilterOperator.EQ, this.SSN_ID_TYPE)
                ],
                and: true
            });

            this._read("/A_BuPaIdentification", {
                filters: [oCombinedFilter]
            }).then(function (oData) {
                var aIdentifications = (oData && oData.results) || [];

                if (aIdentifications.length === 0) {
                    oModel.setProperty("/noDataText", "No business partner found for this identification number.");
                    oModel.setProperty("/busy", false);
                    return;
                }

                // For every identification hit, resolve the business partner's name in parallel.
                var aNamePromises = aIdentifications.map(function (oIdentification) {
                    return this._getBusinessPartnerName(oIdentification.BusinessPartner);
                }.bind(this));

                Promise.all(aNamePromises).then(function (aNames) {
                    var aRows = aIdentifications.map(function (oIdentification, i) {
                        return {
                            ssn: oIdentification.BPIdentificationNumber,
                            idType: oIdentification.BPIdentificationType,
                            bpId: oIdentification.BusinessPartner,
                            name: aNames[i]
                        };
                    });

                    oModel.setProperty("/rows", aRows);
                    oModel.setProperty("/resultCount", aRows.length);
                    oModel.setProperty("/busy", false);
                });
            }.bind(this)).catch(function (oError) {
                oModel.setProperty("/busy", false);
                oModel.setProperty("/noDataText", "Search failed. Please try again.");
                var sMessage = "Search failed.";
                try {
                    var oBody = JSON.parse(oError.responseText);
                    sMessage = (oBody && oBody.error && oBody.error.message && oBody.error.message.value) || sMessage;
                } catch (e) {
                    // ignore parse errors, keep default message
                }
                MessageBox.error(sMessage);
            });
        },

        /**
         * SearchField fires liveChange with an empty value both when the user
         * clears the text manually and when the built-in clear (x) icon is used.
         * Reset the results in that case.
         */
        onSearchFieldLiveChange: function (oEvent) {
            var sValue = oEvent.getParameter("newValue");
            if (!sValue) {
                var oModel = this._oResultsModel;
                oModel.setProperty("/rows", []);
                oModel.setProperty("/resultCount", 0);
                oModel.setProperty("/noDataText", "Enter an SSN 997843001 and press Enter to search.");
            }
        },
        onBpIdPress: function (oEvent) {
            var oCtx = oEvent.getSource().getBindingContext("results");
            if (!oCtx) {
                return;
            }
            var oRow = oCtx.getObject();
            this._openDetail(oRow.bpId);
        },

        _openDetail: function (sBpId) {
            var oBP = {
                operation: "navigation",
                params: {
                    objectKey: "019e3eda-c388-7ff9-be2d-951d7836426e",//sBpId,
                    routingKey: "mdindividualcustomer",
                    viewType: "details"
                }
            };
            window.parent.postMessage(oBP, "*");
        },
        onRowPress: function (oEvent) {
            var oCtx = oEvent.getSource().getBindingContext("results");
            if (!oCtx) {
                return;
            }
            var oRow = oCtx.getObject();
            MessageToast.show(
                "BP " + oRow.bpId + " – " + oRow.name + " (SSN: " + oRow.ssn + ")"
            );
        }
    });
});
