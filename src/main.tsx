import "./chain/polyfill";
import "@fontsource/russo-one/400.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DataProvider } from "./chain/data";
import { Admin } from "./pages/Admin";
import { Arcade } from "./pages/Arcade";
import { Board } from "./pages/Board";
import { Create } from "./pages/Create";
import { Hub } from "./pages/Hub";
import { Me } from "./pages/Me";
import { NotFound } from "./pages/NotFound";
import { QuestPage } from "./pages/QuestPage";
import { Quests } from "./pages/Quests";
import { Toasts } from "./ui/kit";
import { Shell } from "./ui/Shell";
import { WalletProvider } from "./wallet/wallet";
import { GoogleLogin } from "./wallet/google";
import { moveHome } from "./move";

if (!moveHome()) createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <GoogleLogin>
      <WalletProvider>
        <DataProvider>
          <Toasts>
            <Routes>
              <Route element={<Shell />}>
                <Route index element={<Hub />} />
                <Route path="quests" element={<Quests />} />
                <Route path="q/:id" element={<QuestPage />} />
                <Route path="scan/:id/:step" element={<QuestPage />} />
                <Route path="create" element={<Create />} />
                <Route path="board" element={<Board />} />
                <Route path="me" element={<Me />} />
                <Route path="admin" element={<Admin />} />
                <Route path="arcade" element={<Arcade />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Toasts>
        </DataProvider>
      </WalletProvider>
      </GoogleLogin>
    </BrowserRouter>
  </StrictMode>,
);
