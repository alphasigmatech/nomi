import { History } from "../../../features/intelligence/brief";
import { Workspace } from "../../../features/workspace/shell";
export default function Page() {
  return (
    <Workspace title="Daily briefs">
      <History />
    </Workspace>
  );
}
