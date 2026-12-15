import { STATUSES } from '../../utils/constants.js';
import Select from '../ui/Select.jsx';

/** Dropdown for changing an application's status. Fires `onChange(newStatus)` immediately. */
export default function StatusSelect({ value, onChange, disabled }) {
  return (
    <Select
      label="Change status"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </Select>
  );
}
