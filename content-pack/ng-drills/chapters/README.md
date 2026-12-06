# NG 장애 처리 드릴 — 장 색인

## 방법론

| 장 | 제목 | 장의 질문 | 실습(랩) | 새 개념 | 엔진 상태 |
|---|---|---|---|---|---|
| 1 | [장애 처리 방법론](01-method.md) | 증상만 적힌 티켓에서 원인까지 가는 길을 어떻게 짧게 만드는가? | 드릴 D-06(예제) | 장애 처리 6단계, 위→아래·아래→위·나누어 찾기, 장애 보고서 | 엔진 있음 / 설명만 |
| 2 | [2계층 장애 진단](02-layer2-diagnosis.md) | 같은 VLAN끼리도 통신이 안 될 때 어느 포트부터 보는가? | ccna-09-l2-troubleshoot, ccna-30-ts-stp-etherchannel | 포트 → 트렁크 → 묶음 → STP 순서의 점검표 | 검증(ccna-09, ccna-30) |
| 3 | [3계층·서비스 장애 진단](03-layer3-service-diagnosis.md) | 게이트웨이까지는 되는데 그 너머가 안 될 때 어디서 끊겼는지 어떻게 찾는가? | ccna-18-routing-troubleshoot, ccna-31-ts-dhcp-nat, ccna-32-ts-ospf-adjacency, ccna-33-ts-acl-order | 경로 따라가기, 이웃 성립 조건표, 서비스별 점검 순서 | 검증(ccna-18, ccna-31, ccna-32, ccna-33) |

## 드릴

| 드릴 | 제목 | 바탕 랩 | 계층 | 난이도 | 영상 |
|---|---|---|---|---|---|
| [D-01](D-01-access-vlan.md) | 액세스 포트 VLAN 오배정 | ccna-02 | L2 | 하 | V-01 |
| [D-02](D-02-trunk-allowed.md) | 트렁크 허용 VLAN 누락 | ccna-03 | L2 | 하 | V-02 |
| [D-03](D-03-native-vlan.md) | native VLAN 불일치 | ccna-03 | L2 | 중 | V-03 |
| [D-04](D-04-etherchannel-mode.md) | EtherChannel 모드 불일치 | ccna-06 | L2 | 중 | V-04 |
| [D-05](D-05-stp-root.md) | 의도하지 않은 STP 루트 선출 | ccna-05 | L2 | 중 | V-05 |
| [D-06](D-06-default-gateway.md) | 단말 기본 게이트웨이 오류 | ccna-04 | 단말 | 하 | V-06 |
| [D-07](D-07-static-next-hop.md) | 정적 경로 다음 홉 오류 | ccna-14 | L3 | 하 | V-07 |
| [D-08](D-08-ospf-area.md) | OSPF 영역 번호 불일치 | ccna-11 | L3 | 하 | V-08 |
| [D-09](D-09-ospf-timers.md) | OSPF hello·dead 타이머 불일치 | ccna-11 | L3 | 중 | V-08 |
| [D-10](D-10-ospf-passive.md) | 잘못 건 passive-interface | ccna-11 | L3 | 중 | V-09 |
| [D-11](D-11-hsrp-preempt.md) | HSRP preempt 누락 | ccna-16 | L3 | 상 | V-10 |
| [D-12](D-12-dhcp-relay.md) | DHCP 릴레이 누락 | ccna-12 | 서비스 | 중 | V-11 |
| [D-13](D-13-dhcp-excluded.md) | DHCP 제외 범위 누락으로 주소 충돌 | ccna-12 | 서비스 | 중 | V-11 |
| [D-14](D-14-nat-inside-outside.md) | NAT inside·outside 뒤바뀜 | ccna-13 | 서비스 | 중 | V-12 |
| [D-15](D-15-dns-server.md) | DHCP의 DNS 서버 주소 오류 | ccna-12 | 서비스 | 하 | V-13 |
| [D-16](D-16-gre-tunnel.md) | GRE 터널 목적지 오류 | ccna-27 | L3 | 중 | V-14 |
| [D-17](D-17-acl-order.md) | ACL 항목 순서 오류 | ccna-14 | 보안 | 중 | V-15 |
| [D-18](D-18-acl-direction.md) | ACL 적용 방향 오류 | ccna-14 | 보안 | 중 | V-15 |
| [D-19](D-19-port-security.md) | 포트 보안 위반으로 err-disabled | ccna-07 | 보안 | 중 | V-16 |
| [D-20](D-20-dhcp-snooping-trust.md) | DHCP 스누핑 trust 누락 | ccna-08 | 보안 | 상 | V-17 |

드릴 엔진 상태는 모두 "엔진 있음(바탕 랩 검증, 주입·조치를 시뮬레이터에서 실행해 채점 변화 확인, 커밋 54ab2e9) / 빈 곳: 드릴 자동 생성기·랩 파일 주입 필드"다.

## 학습 흐름

1장은 절차를 세운다. 증상을 적고, 가설을 세우고, 확인 명령 하나로 가설을 버리거나 남기는 습관을 D-06 한 문제로 끝까지 보인다.
2장과 3장은 계층별 점검표를 만든다. 보유 장애 처리 랩 6개는 고장이 여러 개 겹친 문제라 점검표를 처음부터 끝까지 써 보는 데 쓴다.
드릴은 고장이 하나다. D-01~D-05는 2장 점검표, D-06~D-16은 3장 점검표, D-17~D-20은 보안 기능이 만든 장애를 다룬다.
드릴 순서는 난이도보다 계층을 따른다. 학습자는 장마다 자기 점검표를 고치면서 드릴을 푼다.
모든 드릴은 장애 보고서(증상, 확인한 명령과 결과, 원인, 조치, 재발 확인)를 남겨야 끝난다. 보고서 양식은 1장에서 정한다.
