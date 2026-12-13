import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './app/AppShell'
import { CharacterDirectoryPage } from './features/directory/CharacterDirectoryPage'
import { CharacterProfilePage } from './features/character/CharacterProfilePage'
import { AtlasPage } from './features/atlas-stage/AtlasPage'
import { LibraryPage } from './features/library/LibraryPage'
import { RelationshipsPage } from './features/relationships/RelationshipsPage'
import { SettingsPage } from './features/settings/SettingsPage'

function App(): React.JSX.Element {
  return (
    <div className="app-root">
      <HashRouter>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route index element={<Navigate to="/atlas" replace />} />
            <Route path="atlas" element={<AtlasPage />} />
            <Route path="archive" element={<CharacterDirectoryPage />} />
            <Route path="characters/:id" element={<CharacterProfilePage />} />
            <Route path="relationships" element={<RelationshipsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="*" element={<Navigate to="/atlas" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </div>
  )
}

export default App
