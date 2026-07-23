import {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class YnabApi implements ICredentialType {
	name = 'ynabApi';
	documentationUrl =
		'https://github.com/liamdmcgarrigle/n8n-nodes-ynab?tab=readme-ov-file#credentials';
	displayName = 'YNAB API';
	icon: Icon = 'file:../nodes/Ynab/ynabLogo.svg';

	genericAuth = true;

	properties: INodeProperties[] = [
		{
			displayName: 'Token',
			name: 'value',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			required: true,
		},
		{
			displayName: 'Budget Id',
			name: 'budgetId',
			type: 'string',
			description: 'The ID in your browser URL right after app.ynab.com/ when the budget is open',
			default: '',
			required: true,
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.value}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.ynab.com/v1',
			url: '=/budgets/{{$credentials.budgetId}}',
		},
	};
}
