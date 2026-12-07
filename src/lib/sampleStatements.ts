export interface SampleStatementPreset {
  id: string;
  label: string;
  filename: string;
  description: string;
  content: string;
}

export const SAMPLE_STATEMENTS: SampleStatementPreset[] = [
  {
    id: "netbanking-delimited",
    label: "NetBanking Delimited (.txt)",
    filename: "Acct_Statement_XX6789_Nov2026.txt",
    description: "Padded comma-delimited HDFC NetBanking export with metadata header & summary footer",
    content: `HDFC BANK LIMITED
Account No     : 50100000000001
Account Holder : SAMPLE ACCOUNT HOLDER
Cust ID        : 00000001
Account Branch : SAMPLE BRANCH
IFSC           : HDFC0000001
Currency       : INR
Statement From : 01/11/2026 To : 18/11/2026

  Date     ,Narration                                                                                           ,Value Dat,Debit Amount        ,Credit Amount       ,Chq/Ref Number   ,Closing Balance
01/11/26   ,NEFT CR-HDFC0000001-ACME TECH SOLUTIONS PVT LTD-SALARY NOV 2026                                    ,01/11/26 ,                0.00,           125000.00,N305261984712345,       168420.50
01/11/26   ,UPI-CRED CLUB-CREDPAY@AXISB-UTIB0000001-430612987451-CREDIT CARD BILL                              ,01/11/26 ,            24580.00,                0.00,0000430612987451,       143840.50
02/11/26   ,UPI-SWIGGY-SWIGGYUPI@AXISBANK-UTIB0000100-430722109841-DINNER ORDER                               ,02/11/26 ,              645.00,                0.00,0000430722109841,       143195.50
02/11/26   ,UPI-BLINKIT-BLINKIT@ICICI-ICIC0000106-430755412098-GROCERIES                                       ,02/11/26 ,             1280.50,                0.00,0000430755412098,       141915.00
03/11/26   ,ACH D- HDFC MUTUAL FUND SIP-998123401                                                               ,03/11/26 ,            15000.00,                0.00,000000998123401 ,       126915.00
03/11/26   ,UPI-UBER INDIA-UBER@AXISBANK-UTIB0000100-430811223344-OFFICE CAB                                   ,03/11/26 ,              384.00,                0.00,0000430811223344,       126531.00
05/11/26   ,UPI-BESCOM ELECTRICITY-BESCOM@SBI-SBIN0000101-431019876543-BILLPAY                                 ,05/11/26 ,             2410.00,                0.00,0000431019876543,       124121.00
05/11/26   ,UPI-SAMPLE FRIEND-FRIEND@OKHDFCBANK-HDFC0000001-431044556677-SPLIT DINNER                          ,05/11/26 ,                0.00,             1850.00,0000431044556677,       125971.00
07/11/26   ,POS 416021XXXXXX9012 AMAZON INDIA MUMBAI                                                            ,07/11/26 ,             4299.00,                0.00,0000431200998877,       121672.00
07/11/26   ,UPI-STARBUCKS INDIA-STARBUCKS@HDFCBANK-HDFC0000001-431299881122-COFFEE                             ,07/11/26 ,              420.00,                0.00,0000431299881122,       121252.00
09/11/26   ,ATM WDL-ATM CASH SAMPLE LOCATION                                                                   ,09/11/26 ,             5000.00,                0.00,0000431400112233,       116252.00
10/11/26   ,UPI-AIRTEL POSTPAID-AIRTEL@HDFCBANK-HDFC0000001-431577889900-MOBILE BILL                           ,10/11/26 ,              999.00,                0.00,0000431577889900,       115253.00
10/11/26   ,UPI-ZOMATO-ZOMATO@ICICI-ICIC0000001-431588990011-LUNCH                                             ,10/11/26 ,              530.00,                0.00,0000431588990011,       114723.00
12/11/26   ,UPI-SHELL PETROL PUMP-SHELL@AXISBANK-UTIB0000001-431711229988-FUEL                                 ,12/11/26 ,             2800.00,                0.00,0000431711229988,       111923.00
14/11/26   ,IMPS-431912345678-SAMPLE CLIENT-FREELANCE DESIGN CONSULTING                                        ,14/11/26 ,                0.00,            18500.00,0000431912345678,       130423.00
14/11/26   ,UPI-MYNTRA DESIGNS-MYNTRA@ICICI-ICIC0000106-431955667788-APPAREL                                   ,14/11/26 ,             3199.00,                0.00,0000431955667788,       127224.00
16/11/26   ,UPI-LANDLORD RENT-LANDLORD@SBI-SBIN0001122-432133445566-NOV HOUSE RENT                             ,16/11/26 ,            28000.00,                0.00,0000432133445566,        99224.00
18/11/26   ,INT.COLL:-SAVINGS BANK INTEREST                                                                    ,18/11/26 ,                0.00,             1142.50,0000000000000000,       100366.50
18/11/26   ,UPI-DMART READY-DMART@HDFCBANK-HDFC0000001-432399112233-MONTHLY GROCERY                            ,18/11/26 ,             3640.00,                0.00,0000432399112233,        96726.50

STATEMENT SUMMARY :-
Opening Balance : 43,420.50   Dr Count : 15   Cr Count : 4   Debits : 93,186.50   Credits : 146,492.50   Closing Balance : 96,726.50`,
  },
  {
    id: "tab-delimited",
    label: "Tab-Delimited Export (.txt)",
    filename: "HDFC_Tab_Statement_Oct2026.txt",
    description: "Tab-separated HDFC mobile/netbanking statement with Withdrawal Amt & Deposit Amt columns",
    content: `Date\tNarration\tChq./Ref.No.\tValue Dt\tWithdrawal Amt.\tDeposit Amt.\tClosing Balance
01/10/2026\tNEFT CR-ICIC0000101-TECHSPARK LABS-OCT PAYROLL\tN27426001122\t01/10/2026\t\t95000.00\t128450.00
02/10/2026\tUPI-ZEPTO-ZEPTO@YBL-YESB0000001\t000042751122\t02/10/2026\t890.00\t\t127560.00
02/10/2026\tUPI-NETFLIX INDIA-NETFLIX@AXISBANK\t000042758899\t02/10/2026\t649.00\t\t126911.00
04/10/2026\tUPI-IRCTC-IRCTC@PAYTM\t000042771100\t04/10/2026\t2185.00\t\t124726.00
06/10/2026\tUPI-SWIGGY-SWIGGY@ICICI\t000042793344\t06/10/2026\t495.00\t\t124231.00
08/10/2026\tIMPS-4281990011-DIVIDEND PAYOUT\t000042819900\t08/10/2026\t\t4200.00\t128431.00
10/10/2026\tPOS 416021XXXXXX9012 CROMA ELECTRONICS\t000042834455\t10/10/2026\t12990.00\t\t115441.00`,
  },
];
