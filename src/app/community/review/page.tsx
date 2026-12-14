import { Workspace } from "../../../features/workspace/shell";
import { Community } from "../../../features/workspace/community";
export default function Page() {
  return (
    <Workspace title="Review submissions" access="admin">
      <Community tab="review" />
    </Workspace>
  );
}
