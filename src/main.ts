import { config } from "./config";
import { createInfoDialog } from "./dialog";
import { setupInteractions } from "./interactions";
import { renderSiteContent } from "./siteContent";

const openInfoDialog = createInfoDialog();
renderSiteContent(config, openInfoDialog);
setupInteractions(config.event.teaserVideo);
