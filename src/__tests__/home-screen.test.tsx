import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/(app)/home';

describe('HomeScreen', () => {
  it('shows the Green Leaf placeholder content', async () => {
    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Green Leaf' })).toBeOnTheScreen();
    expect(screen.getByText('Regenerative farming pilot program')).toBeOnTheScreen();
  });
});
