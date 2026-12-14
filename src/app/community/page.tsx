import { Workspace } from "../../features/workspace/shell";
import { Community } from "../../features/workspace/community";
export default function Page() {
  return (
    <Workspace title="Community" access="public">
      <Community tab="explore" />
    </Workspace>
  );
}
