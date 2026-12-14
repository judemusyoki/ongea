// React
import type { FC } from 'react'

/** Three bars that move while someone is talking. Decoration: the word beside them says it. */
const Bars: FC = () => {
  return (
    <span className='bars' aria-hidden='true' data-testid='bars'>
      <i />
      <i />
      <i />
    </span>
  )
}

export default Bars
