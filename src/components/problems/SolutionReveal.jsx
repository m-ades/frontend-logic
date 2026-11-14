import { Box, Typography } from '@mui/material'

export default function SolutionReveal({ show = false, children }) {
  if (!show) return null
  return (
    <Box sx={{ width: '100%', mt: 3 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 2, fontWeight: 600, color: 'primary.main' }}>
        Correct Answer
      </Typography>
      {children}
    </Box>
  )
}
