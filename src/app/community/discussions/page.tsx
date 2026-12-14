import { Workspace } from "../../../features/workspace/shell";
import { Community } from "../../../features/workspace/community";
export default function Page() {
  return (
    <Workspace title="Discussions" access="public">
      <Community tab="discussions" />
    </Workspace>
  );
}
