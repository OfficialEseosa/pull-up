import { Link, Routes, Route } from "react-router"
import AppShell from "./components/AppShell.jsx"
import SignUp from "./pages/SignUp.jsx"
import LogIn from "./pages/LogIn.jsx"
import Home from "./pages/Home.jsx"
import EventDetail from "./pages/EventDetail.jsx"
import Groups from "./pages/Groups.jsx"
import { NewGroup, EditGroup } from "./pages/GroupForm.jsx"
import GroupDetail from "./pages/GroupDetail.jsx"
import MyPlans from "./pages/MyPlans.jsx"
import Crews from "./pages/Crews.jsx"
import CrewDetail from "./pages/CrewDetail.jsx"
import Notifications from "./pages/Notifications.jsx"
import Person from "./pages/Person.jsx"
import Profile from "./pages/Profile.jsx"
import Admin from "./pages/Admin.jsx"

// What shows for an address that isn't one of the pages below
function NotFound() {
  return (
    <div className="notice">
      <p><strong>That page doesn't exist.</strong> The link may be old, or the group may have been cancelled.</p>
      <Link className="button button-quiet" to="/home">Back to events</Link>
    </div>
  )
}

// Maps each URL to the page component it shows
function App() {
  return (
    <Routes>
      {/* Home address (localhost:5173) shows the sign up page */}
      <Route path="/" element={<SignUp />} />
      <Route path="/login" element={<LogIn />} />

      {/* Every page in here needs you to be logged in.
          AppShell checks that, draws the top bar, and shows the matching page inside it.
          A ":id" in a path is a blank that matches anything, so /groups/12 and /groups/40 both show GroupDetail. */}
      <Route element={<AppShell />}>
        <Route path="/home" element={<Home />} />
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/groups/new" element={<NewGroup />} />
        <Route path="/groups/:id" element={<GroupDetail />} />
        <Route path="/groups/:id/edit" element={<EditGroup />} />
        <Route path="/plans" element={<MyPlans />} />
        <Route path="/crews" element={<Crews />} />
        <Route path="/crews/:id" element={<CrewDetail />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/people/:id" element={<Person />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/admin" element={<Admin />} />
        {/* "*" catches every address that didn't match anything above */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default App
