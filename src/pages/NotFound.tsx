import { Link } from "react-router-dom";
import { Empty } from "../ui/kit";

export function NotFound({ what = "page" }: { what?: string }) {
  return (
    <main className="page">
      <div className="panel">
        <Empty title={`This ${what} is lost in the mist`}>
          It may not exist, or Solana hasn't shown it to us yet. <Link className="link" to="/quests">Back to the quest board</Link>
        </Empty>
      </div>
    </main>
  );
}
