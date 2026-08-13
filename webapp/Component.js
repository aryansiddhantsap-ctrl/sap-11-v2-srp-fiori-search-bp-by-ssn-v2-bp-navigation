sap.ui.define([
    "sap/ui/core/UIComponent",
    "searchbyssn/model/models"
], (UIComponent, models) => {
    "use strict";

    return UIComponent.extend("searchbyssn.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // set the device model
            this.setModel(models.createDeviceModel(), "device");

            // set an empty JSON model that will hold search results
            this.setModel(models.createResultsModel(), "results");

            // enable routing
            this.getRouter().initialize();
        }
    });
});