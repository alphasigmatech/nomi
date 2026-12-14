import { Workspace } from "../../../features/workspace/shell";
import { Community } from "../../../features/workspace/community";
export default function Page() {
  return (
    <Workspace title="My posts" access="member">
      <Community tab="mine" />
    </Workspace>
  );
}
