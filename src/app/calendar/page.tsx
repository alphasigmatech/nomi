import { Radar } from "../../features/terminal/radar";
import { AccountShell } from "../../features/member/account-page";
import { EconomicCalendar } from "../../features/terminal/overview";
export default function CalendarPage() {
  return (
    <AccountShell>
      <div className="account-heading">
        <div>
          <div className="eyebrow">INTELLIGENCE / EVENTS</div>
          <h1>Economic Calendar</h1>
        </div>
      </div>
      <div className="calendar-page">
        <Radar expanded />
        <EconomicCalendar />
      </div>
    </AccountShell>
  );
}
