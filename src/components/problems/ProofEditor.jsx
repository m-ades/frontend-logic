import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Box, IconButton, Stack, useMediaQuery, useTheme } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import DerivationTable from './derivation/DerivationTable.jsx'
import useIsPhone from '../../hooks/useIsPhone.js'
import { useProblemChecker } from '../../hooks/useProblemChecker.js'
import { useProblem } from './ProblemContext.jsx'

const overlaySx = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: '100%',
  maxWidth: '100%',
  boxSizing: 'border-box',
  margin: 0,
  padding: 0,
  zIndex: 1300,
  bgcolor: 'background.paper',
  overflowX: 'hidden',
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
}

export default function ProofEditor({ proof, savedState, onStateChange, fixedLines = null, hideActions = false }) {
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md')) // compact layout: phone + tablet
  const isPhone = useIsPhone() // fullscreen only on phones
  // the tabs own fullscreen so next keeps it open, outside them it is local
  const { fullScreen } = useProblem()
  const [localFullScreen, setLocalFullScreen] = useState({ open: false, focusTarget: null })
  const { open: fullScreenOpen, focusTarget } = fullScreen ?? localFullScreen
  const openFullScreen = (target) => (fullScreen
    ? fullScreen.openFullScreen(target ?? null)
    : setLocalFullScreen({ open: true, focusTarget: target ?? null }))
  const closeFullScreen = () => (fullScreen
    ? fullScreen.closeFullScreen()
    : setLocalFullScreen({ open: false, focusTarget: null }))
  const checker = useProblemChecker({ onStateChange })

  if (!proof) return null

  const table = (isFullScreen) => (
    <DerivationTable
      proof={proof}
      savedState={savedState}
      onStateChange={onStateChange}
      checker={checker}
      isMobile={isMobile}
      isPhone={isPhone}
      isFullScreen={isFullScreen}
      initialFocusLineIndex={isFullScreen ? focusTarget?.lineIndex : null}
      initialFocusField={isFullScreen ? focusTarget?.field : null}
      onOpenFullScreen={openFullScreen}
      onCloseFullScreen={closeFullScreen}
      logicSystem={proof.logicSystem}
      fixedLines={fixedLines}
      hideActions={hideActions}
    />
  )

  return (
    <>
      {isPhone && fullScreenOpen && typeof document !== 'undefined' && createPortal(
        <Box sx={overlaySx}>
          {/* close bar: left padding only (table below stays edge-to-edge) */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1, pb: 1, pl: 2, pr: 0, flexShrink: 0 }}>
            <IconButton onClick={closeFullScreen} aria-label="Close full screen" size="large" sx={{ color: 'text.primary' }}>
              <CloseIcon />
            </IconButton>
          </Box>
          {table(true)}
        </Box>,
        document.body
      )}
      <Stack spacing={3} sx={{ px: 0, width: '100%', alignItems: 'stretch', flexGrow: 1 }}>
        {/* fullscreen is phone only so desktop keeps the inline table */}
        {(!fullScreenOpen || !isPhone) && table(false)}
      </Stack>
    </>
  )
}
