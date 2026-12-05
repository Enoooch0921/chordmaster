import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import TeamPermissionDashboard from './TeamPermissionDashboard';

it('lists setlists in natural order, Chinese numerals included, with unfiled setlists last', () => {
  const setlist = (id: string, name: string, projectId: string | null) => ({ id, name, projectId, archived: false });
  render(<TeamPermissionDashboard language="zh" selection={null} onSelect={() => {}} data={{
    projects: [{ id: 'hk', name: '香港烈火', archived: false }, { id: 'la', name: '洛杉磯烈火', archived: false }],
    setlists: [
      setlist('a', '聚會四', 'la'), setlist('b', '聚會三', 'la'), setlist('c', '聚會十一', 'la'), setlist('d', '聚會五（主日）', 'la'),
      setlist('e', '聚會二', 'la'), setlist('f', '聚會一', 'la'), setlist('g', '備用', null), setlist('h', '聚會二', 'hk'),
    ],
  } as never}/>);
  fireEvent.click(screen.getByRole('button', { name: /歌單/ }));
  const groups = screen.getAllByRole('region').filter(group => group.getAttribute('aria-label') !== '專案與歌單權限');
  expect(groups.map(group => group.getAttribute('aria-label'))).toEqual(['洛杉磯烈火', '香港烈火', '未分類歌單']);
  expect(within(groups[0]).getAllByRole('button').map(button => button.textContent?.trim()))
    .toEqual(['聚會一', '聚會二', '聚會三', '聚會四', '聚會五（主日）', '聚會十一']);
});
