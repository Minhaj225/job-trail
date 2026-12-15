import Badge from '../ui/Badge.jsx';
import { STATUS_STYLES } from '../../utils/constants.js';

/** Coloured pill showing an application's status (always with its text label). */
export default function StatusBadge({ status }) {
  return <Badge className={STATUS_STYLES[status]}>{status}</Badge>;
}
