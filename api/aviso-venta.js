import { saleNoticeHandler } from '../server/sale-notice.js';
import { sendWorkshopMail } from '../server/workshop-mail.js';

export default { fetch: saleNoticeHandler(sendWorkshopMail) };
