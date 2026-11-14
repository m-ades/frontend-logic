import { createContext, useContext } from 'react'

// per problem settings the frame, buttons and checker read without prop drilling
export const ProblemContext = createContext({})

export const useProblem = () => useContext(ProblemContext)
