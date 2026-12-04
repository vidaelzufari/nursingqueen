import {renderHook} from '@testing-library/react-native';
import {useDurationFormatter} from '@/i18n/useDurationFormatter';
import {formatStoredDate} from '@/services/storedDate';
it.each([undefined,null,'','broken','2026-99-99'])('keeps unreadable saved dates empty: %s',value=>{
 expect(formatStoredDate(value,'yyyy-MM-dd HH:mm')).toBe('');
});
it('formats a valid timestamp without changing the original stored precision',()=>{
 const value='2026-12-04T08:09:37.123Z';
 expect(formatStoredDate(value,'yyyy-MM-dd HH:mm')).toBe('2026-12-04 08:09');
 expect(value).toBe('2026-12-04T08:09:37.123Z');
});

jest.mock('react-i18next',()=>({useTranslation:()=>({t:(key:string)=>key})}));
it('never renders NaN or Infinity as an elapsed duration from a damaged record',()=>{
 const hook=renderHook(useDurationFormatter);
 for(const value of [NaN,Infinity,-Infinity])expect(hook.result.current(value)).toBe('—');
 hook.unmount();
});
