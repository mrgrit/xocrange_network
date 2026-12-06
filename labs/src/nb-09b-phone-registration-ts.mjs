// NB 9-2: 등록되지 않은 IP 전화기 문제 해결 — nb-09a 정답에 고장 세 개(옵션 150 주소, PoE 꺼짐, CDP 꺼짐)를 넣은 드릴
import { drill } from '../../tools/lab-kit.mjs';
import base from './nb-09a-voip-cucme.mjs';

export default drill(base, {
  id: 'nb-09b-phone-registration-ts',
  title: 'NB 9-2 — 등록되지 않은 전화기',
  level: 2,
  minutes: 30,
  topics: ['IP 전화기 등록 문제 해결', 'show ephone', 'DHCP 옵션 150', 'PoE', 'show power inline', 'CDP 음성 VLAN 알림', 'show cdp neighbors'],
  task: `[상황] 장애 티켓: "영업팀에 새로 들인 전화기 3대가 모두 화면에 '등록 중'만 뜨고 전화가 안 된다. Phone1 뒤에 연결한 PC1은 게이트웨이로 ping도 안 된다." 실습 9-1과 같은 구성(CME, SW1, Phone1~3, PC1·PC2)이다. 설치 업체가 마지막에 설정 몇 곳을 손댄 뒤로 이렇게 되었다고 한다. 원인을 찾아 고치고, 하나를 고칠 때마다 무엇이 달라졌는지 확인한다. 설정을 처음부터 다시 넣지 말고 원인이 된 곳만 바로잡는다.

[주소]
| VLAN | 이름 | 대역 | 게이트웨이 (CME) |
|---|---|---|---|
| 10 | SALES | 10.20.10.0/24 | Gi0/0.10 10.20.10.1 |
| 50 | VOICE | 10.20.50.0/24 | Gi0/0.50 10.20.50.1 |
CME는 통화 서버이자 DHCP 서버이고, 전화기 설정 파일(TFTP)도 CME가 준다. 전화기는 SW1에서 PoE로 전원을 받는다.

[과제]
1. CME에서 show ephone과 show ip dhcp binding으로 전화기가 어디까지 진행했는지(주소를 받았는지, 어느 대역 주소인지) 본다.
2. 전화기 화면(전화기 아이콘을 눌러 여는 창)의 상태 메시지와 CME의 DHCP 풀 설정을 비교해 원인을 찾고 고친다.
3. SW1에서 show power inline, show cdp neighbors, show interfaces <포트> switchport로 포트별 차이를 찾아 고친다.
4. 세 전화기가 모두 등록되고 서로 통화가 되는지, PC1이 데이터 VLAN 주소를 받는지 확인한다.

[확인]
- CME: show ephone registered에 전화기 세 대
- 전화기 창에서 다른 전화기 번호로 걸어 "연결됨"
- PC1: ipconfig의 주소가 10.20.10.0/24`,
  inject: [
    { device: 'CME', config: 'ip dhcp pool VOICE\nno option 150\noption 150 ip 10.20.100.10' },
    { device: 'SW1', config: 'interface FastEthernet0/1\npower inline never' },
    { device: 'SW1', config: 'interface FastEthernet0/2\nno cdp enable' },
  ],
  fix: {
    config: {
      CME: `ip dhcp pool VOICE
        no option 150
        option 150 ip 10.20.50.1`,
      SW1: `interface FastEthernet0/1
        power inline auto
        interface FastEthernet0/2
        cdp enable`,
    },
  },
});
