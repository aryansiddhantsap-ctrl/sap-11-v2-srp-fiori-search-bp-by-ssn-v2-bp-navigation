sap.ui.define([
    "sap/ui/model/json/JSONModel",
    "sap/ui/Device"
],
    function (JSONModel, Device) {
        "use strict";

        return {
            /**
             * Provides runtime information for the device the UI5 app is running on as a JSONModel.
             * @returns {sap.ui.model.json.JSONModel} The device model.
             */
            createDeviceModel: function () {
                var oModel = new JSONModel(Device);
                oModel.setDefaultBindingMode("OneWay");
                return oModel;
            },
            /**
            * Model that holds the search state and the flattened result rows
            * (SSN / Identification Number, Name, Business Partner ID).
            */
            createResultsModel: function () {
                return new JSONModel({
                    busy: false,
                    ssn: "",
                    rows: [],
                    resultCount: 0,
                    noDataText: "Enter an SSN and press Enter to search."
                });
            }
        };

    });