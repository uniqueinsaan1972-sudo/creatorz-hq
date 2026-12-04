import { Route, Routes } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import ProtectedRoute from "@/components/layout/ProtectedRoute";
import Login from "@/pages/Login";
import ResetPassword from "@/pages/ResetPassword";
import Home from "@/pages/Home";
import Studio from "@/pages/Studio";
import Upload from "@/pages/Upload";
import Ideas from "@/pages/Ideas";
import VideoLibrary from "@/pages/VideoLibrary";
import Publishing from "@/pages/Publishing";
import Calendar from "@/pages/Calendar";
import Analytics from "@/pages/Analytics";
import AIAssistant from "@/pages/AIAssistant";
import Comments from "@/pages/Comments";
import ThumbnailStudio from "@/pages/ThumbnailStudio";
import Team from "@/pages/Team";
import Settings from "@/pages/Settings";
import NotFound from "@/pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<Home />} />
          <Route path="studio" element={<Studio />} />
          <Route path="upload" element={<Upload />} />
          <Route path="ideas" element={<Ideas />} />
          <Route path="library" element={<VideoLibrary />} />
          <Route path="publishing" element={<Publishing />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="ai" element={<AIAssistant />} />
          <Route path="comments" element={<Comments />} />
          <Route path="thumbnails" element={<ThumbnailStudio />} />
          <Route path="team" element={<Team />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
